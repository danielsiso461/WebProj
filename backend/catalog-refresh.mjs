import { createHash, timingSafeEqual } from 'node:crypto';
import { refresh as refreshOfficialCatalog } from '../scripts/fetch-academic-courses.mjs';

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const LOCAL_HOST = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;
const PASSWORD_PATTERN = /^[A-Za-z0-9_-]{24,128}$/;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;
const DEPARTMENTS = new Set([
    'softwareEngineering',
    'computerScience',
    'informationSystems',
    'all',
]);
const MAX_BODY = 256;
const COOLDOWN_MS = 30_000;
const digest = (value) => createHash('sha256').update(value).digest();

function send(res, status, body, headers = {}) {
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        ...headers,
    });
    res.end(JSON.stringify(body));
}

async function readRequest(req) {
    const chunks = [];
    let length = 0;
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        length += chunk.length;
        if (length > MAX_BODY) {
            req.resume();
            return null;
        }
        chunks.push(chunk);
    }
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (
        !body ||
        !DEPARTMENTS.has(body.department) ||
        Object.keys(body).some((key) => !['department', 'password'].includes(key))
    )
        return null;
    return body;
}

export function createCatalogRefreshHandler({
    token,
    password,
    refresh = refreshOfficialCatalog,
    onSuccess,
    now = Date.now,
} = {}) {
    const expectedToken =
        typeof token === 'string' && TOKEN_PATTERN.test(token) ? digest(token) : null;
    const expectedPassword =
        typeof password === 'string' && PASSWORD_PATTERN.test(password) ? digest(password) : null;
    let failures = 0;
    let credentialBlockedUntil = 0;
    let running = false;
    let retryAfter = 0;

    return async (req, res) => {
        const { host, origin, authorization } = req.headers;
        const allowedOrigin = host && 'http://' + host.toLowerCase();
        const localRequest =
            LOOPBACK.has(req.socket.remoteAddress) &&
            LOCAL_HOST.test(host || '') &&
            req.headers['sec-fetch-site'] !== 'cross-site' &&
            (!origin || origin === allowedOrigin);
        if (!localRequest) return send(res, 403, { error: 'origin' });
        if (req.method === 'GET') {
            return send(res, 200, {
                available: Boolean(expectedToken || expectedPassword),
                ...(expectedPassword && { webAvailable: true }),
            });
        }
        if (req.method !== 'POST')
            return send(res, 405, { error: 'method' }, { Allow: 'GET, POST' });
        if (origin !== allowedOrigin) return send(res, 403, { error: 'origin' });
        if (!expectedToken && !expectedPassword) return send(res, 503, { error: 'disabled' });
        const presentedToken = authorization?.startsWith('Bearer ') ? authorization.slice(7) : '';
        const legacy = Boolean(authorization);
        if (
            legacy &&
            (!expectedToken ||
                !TOKEN_PATTERN.test(presentedToken) ||
                !timingSafeEqual(digest(presentedToken), expectedToken))
        ) {
            return send(res, 403, { error: 'credential' });
        }
        if (!legacy && !expectedPassword) return send(res, 403, { error: 'credential' });
        if (req.headers['content-type']?.split(';', 1)[0] !== 'application/json') {
            return send(res, 415, { error: 'invalid' });
        }
        if (Number(req.headers['content-length']) > MAX_BODY)
            return send(res, 413, { error: 'invalid' }, { Connection: 'close' });
        let request;
        try {
            request = await readRequest(req);
        } catch {
            return send(res, 400, { error: 'invalid' });
        }
        if (!request || (legacy && Object.hasOwn(request, 'password')))
            return send(res, 400, { error: 'invalid' });
        const { department, password: presentedPassword } = request;
        if (!legacy) {
            if (now() < credentialBlockedUntil)
                return send(res, 429, { error: 'busy' }, { 'Retry-After': '30' });
            if (
                typeof presentedPassword !== 'string' ||
                !PASSWORD_PATTERN.test(presentedPassword) ||
                !timingSafeEqual(digest(presentedPassword), expectedPassword)
            ) {
                if (++failures === 5) {
                    credentialBlockedUntil = now() + COOLDOWN_MS;
                    failures = 0;
                }
                return send(res, 403, { error: 'credential' });
            }
            failures = 0;
        }
        if (running || now() < retryAfter) {
            return send(
                res,
                429,
                { error: 'busy' },
                { 'Retry-After': String(Math.max(1, Math.ceil((retryAfter - now()) / 1000))) },
            );
        }
        running = true;
        try {
            const snapshot = await refresh(department, true, {
                signal: AbortSignal.timeout(department === 'all' ? 90_000 : 45_000),
            });
            onSuccess?.(snapshot);
            return send(res, 200, snapshot);
        } catch {
            return send(res, 502, { error: 'refresh' });
        } finally {
            retryAfter = now() + COOLDOWN_MS;
            running = false;
        }
    };
}
