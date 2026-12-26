import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

import { createGeminiInterpreter, createGeminiProvider } from './gemini.mjs';
import {
    DEFAULT_MODEL,
    ProviderError,
    describeProviderError,
    geminiSettings,
} from './gemini-transport.mjs';
import {
    MAX_QUESTION_LENGTH,
    isIntentCode,
    redactQuestion,
    validateInterpretation,
} from './academic-intent.mjs';
import { createCatalogRefreshHandler } from './catalog-refresh.mjs';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const MAX_BODY = 2048;
const LANGUAGES = new Set(['he', 'ar', 'en']);
const DEPARTMENTS = new Set(['softwareEngineering', 'computerScience', 'informationSystems']);
const INTENTS = new Set(['overview', 'prerequisites', 'comparison', 'recommendations']);
function isRecord(value) {
    return value && typeof value === 'object' && !Array.isArray(value);
}

function officialCurriculum(record) {
    return (
        ['cached-official', 'verified-official'].includes(record?.verificationStatus) &&
        /^https:\/\/(?:w3\.braude\.ac\.il|braude\.ac\.il|info\.braude\.ac\.il)\//.test(
            record.sourceUrl,
        )
    );
}

function validScope({ language, department }) {
    return LANGUAGES.has(language) && (department === null || DEPARTMENTS.has(department));
}

function validInput(value) {
    if (!isRecord(value)) return false;
    const { language, intent, department, courseCodes } = value;
    return (
        Object.keys(value).every((key) =>
            ['language', 'intent', 'department', 'courseCodes'].includes(key),
        ) &&
        validScope({ language, department }) &&
        INTENTS.has(intent) &&
        Array.isArray(courseCodes) &&
        courseCodes.length > 0 &&
        courseCodes.length <= 6 &&
        courseCodes.every(isIntentCode)
    );
}

function selectRecords(catalog, { department, courseCodes }) {
    const selected = [];
    for (const code of new Set(courseCodes)) {
        const course = catalog.find((entry) => entry.code === code);
        const scoped =
            course?.curricula?.find((record) => record.department === department) ??
            (department === null && course?.curricula?.length === 1
                ? course.curricula[0]
                : undefined);
        if (!officialCurriculum(scoped)) continue;
        const {
            name,
            credits,
            semester,
            elective,
            academicYear,
            prerequisites,
            corequisites,
            sourceUrl,
            retrievedAt,
        } = scoped;
        selected.push({
            code,
            name,
            credits,
            semester,
            elective,
            academicYear,
            prerequisites,
            corequisites,
            sourceUrl,
            retrievedAt,
        });
    }
    return selected;
}

function intentCourses(catalog, department, translations, language) {
    const courses = [];
    for (const { code, curricula = [] } of catalog) {
        if (!isIntentCode(code)) continue;
        const scoped = curricula
            .filter(
                (record) =>
                    (department === null || record.department === department) &&
                    officialCurriculum(record) &&
                    typeof record.name === 'string',
            )
            .sort((left, right) =>
                String(right.academicYear).localeCompare(String(left.academicYear)),
            )[0];
        if (!scoped) continue;
        const course = { code, name: scoped.name.slice(0, 160) };
        const translation = translations[code]?.[language];
        if (typeof translation === 'string') course.translation = translation.slice(0, 160);
        courses.push(course);
    }
    return courses;
}

function readIntent(value, catalog, translations) {
    if (
        !isRecord(value) ||
        !validScope(value) ||
        value.consent !== true ||
        Object.keys(value).some(
            (key) => !['language', 'department', 'question', 'consent', 'context'].includes(key),
        ) ||
        typeof value.question !== 'string' ||
        !value.question.trim() ||
        value.question.length > MAX_QUESTION_LENGTH
    )
        return null;

    const courses = intentCourses(catalog, value.department, translations, value.language);
    const codes = new Set(courses.map(({ code }) => code));
    let context;
    if (value.context !== undefined) {
        if (!isRecord(value.context)) return null;
        const { awaiting, ...prior } = value.context;
        context = validateInterpretation(prior, codes);
        if (
            !context ||
            (awaiting !== undefined &&
                !['semester', 'credits', 'course', 'comparison'].includes(awaiting))
        )
            return null;
        if (awaiting) context.awaiting = awaiting;
    }
    const question = redactQuestion(value.question, codes);
    if (!/[\p{L}\p{N}]/u.test(question.replaceAll('[redacted]', ''))) return null;
    return { language: value.language, question, context, courses, codes };
}

function localOrigin(req) {
    const host = req.headers.host || '';
    if (
        !/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host) ||
        req.headers['sec-fetch-site'] === 'cross-site'
    )
        return false;
    try {
        const origin = req.headers.origin;
        return !origin || new URL(origin).host === host;
    } catch {
        return false;
    }
}

const json = (res, status, body, headers = {}) => {
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        ...headers,
    });
    res.end(JSON.stringify(body));
};

async function readJson(req) {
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
    try {
        return JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
        return null;
    }
}

export async function createApplication({
    provider = null,
    interpreter = null,
    responseProvider,
    providerModel = DEFAULT_MODEL,
    configurationError = null,
    catalog,
    courseNames,
    now = Date.now,
    catalogRefreshToken,
    catalogRefreshPassword,
    refreshCatalog,
} = {}) {
    const snapshot = JSON.parse(await readFile(resolve(projectRoot, 'data/catalog.json'), 'utf8'));
    catalog ??= snapshot.CATALOG;
    courseNames ??= snapshot.courseNames;
    const handleCatalogRefresh = createCatalogRefreshHandler({
        token: catalogRefreshToken,
        password: catalogRefreshPassword,
        refresh: refreshCatalog,
        onSuccess: (snapshot) => {
            catalog = snapshot.catalog;
        },
    });
    const timestamps = [];
    let active = 0;
    let pausedUntil = 0;

    let connection = null;
    let lastSuccess = null;
    let lastError = configurationError ? errorMetadata(configurationError) : null;

    function errorMetadata(error) {
        const { code, httpStatus, proxyStatus } = describeProviderError(error);
        return { code, httpStatus, ...(proxyStatus && { proxyStatus }) };
    }

    function status() {
        let state;
        if (configurationError?.code === 'invalid-model') state = 'unavailable';
        else if (!provider && !interpreter) state = 'unconfigured';
        else if (!connection || now() - connection.at >= 5 * 60_000) state = 'untested';
        else state = connection.state;
        return {
            state,
            provider: 'gemini',
            model: providerModel,
            lastSuccess,
            lastError,
            fallback: state !== 'connected',
        };
    }

    function recordConnection(error = null) {
        if (responseProvider !== 'gemini') return;
        const at = now();
        connection = { state: error ? 'unavailable' : 'connected', at };
        lastError = error ? errorMetadata(error) : null;
        if (!error) lastSuccess = new Date(at).toISOString();
    }

    async function runProvider(res, task) {
        const time = now();
        while (timestamps.length && timestamps[0] <= time - 60_000) timestamps.shift();
        if (time < pausedUntil || timestamps.length >= 6 || active >= 2) {
            const next = Math.max(
                pausedUntil,
                timestamps.length >= 6 ? timestamps[0] + 60_000 : time + 2000,
            );
            return json(
                res,
                429,
                { error: 'quota' },
                { 'Retry-After': String(Math.ceil((next - time) / 1000)) },
            );
        }
        timestamps.push(time);
        active += 1;
        try {
            const result = await task();
            recordConnection();
            return json(res, 200, {
                ...result,
                ...(responseProvider && { provider: responseProvider }),
            });
        } catch (error) {
            recordConnection(error ?? new ProviderError('unavailable'));
            if (error?.code === 'quota') {
                pausedUntil = now() + 60_000;
                return json(res, 429, { error: 'quota' }, { 'Retry-After': '60' });
            }
            if (error?.code === 'timeout' || error?.code === 'provider-timeout')
                return json(res, 504, { error: 'timeout' });
            return json(res, 502, { error: 'unavailable' });
        } finally {
            active -= 1;
        }
    }

    return createServer({ requestTimeout: 10_000, headersTimeout: 8_000 }, async (req, res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader(
            'Content-Security-Policy',
            "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
        );
        res.setHeader('Referrer-Policy', 'no-referrer');
        const path = req.url.split('?', 1)[0];
        if (path === '/api/admin/catalog-refresh') return handleCatalogRefresh(req, res);
        if (path === '/api/ai/status') {
            if (req.method !== 'GET') return json(res, 405, { error: 'method' }, { Allow: 'GET' });
            if (!localOrigin(req)) return json(res, 403, { error: 'origin' });
            return json(res, 200, status());
        }
        if (path === '/api/ai' || path === '/api/ai/intent') {
            if (req.method !== 'POST')
                return json(res, 405, { error: 'method' }, { Allow: 'POST' });
            if (!localOrigin(req)) return json(res, 403, { error: 'origin' });
            if (req.headers['content-type']?.split(';', 1)[0] !== 'application/json')
                return json(res, 415, { error: 'content-type' });
            if (Number(req.headers['content-length']) > MAX_BODY)
                return json(res, 413, { error: 'size' }, { Connection: 'close' });
            let body;
            try {
                body = await readJson(req);
            } catch {
                return json(res, 400, { error: 'invalid-request' });
            }
            if (path === '/api/ai/intent') {
                const input = readIntent(body, catalog, courseNames);
                if (!input) return json(res, 400, { error: 'invalid-request' });
                if (!interpreter) return json(res, 503, { error: 'disabled' });
                if (!input.courses.length) return json(res, 422, { error: 'no-context' });
                const { codes, ...prompt } = input;
                return runProvider(res, async () => {
                    const interpretation = validateInterpretation(await interpreter(prompt), codes);
                    if (!interpretation) throw new ProviderError('invalid-response');
                    return { interpretation };
                });
            }
            if (!validInput(body)) return json(res, 400, { error: 'invalid-request' });
            if (!provider) return json(res, 503, { error: 'disabled' });
            const records = selectRecords(catalog, body);
            if (!records.length) return json(res, 422, { error: 'no-context' });
            return runProvider(res, async () => {
                const result = await provider({
                    language: body.language,
                    intent: body.intent,
                    records,
                });
                const sources = records
                    .filter(({ code }) => result.courseCodes.includes(code))
                    .map(({ code, sourceUrl }) => ({ code, sourceUrl }));
                return { answer: result.answer, sources };
            });
        }
        res.writeHead(404).end();
    });
}
export function aiService() {
    const { key, model, error } = geminiSettings();
    const options = error ? undefined : { key, model };
    return createApplication({
        provider: createGeminiProvider(options),
        interpreter: createGeminiInterpreter(options),
        responseProvider: 'gemini',
        providerModel: model,
        configurationError: error,
        catalogRefreshToken: process.env.SWBOT_CATALOG_REFRESH_TOKEN,
        catalogRefreshPassword: process.env.SWBOT_CATALOG_ADMIN_PASSWORD,
    });
}
