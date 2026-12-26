import { openStore } from './backend/store.js';
import { aiService } from './backend/server.mjs';
const ai = await aiService();
import { createLiveSearch } from './lib/live-search.js';
import { combineKnowledge } from './public/programs.js';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.dirname(fileURLToPath(import.meta.url));
const routes = new Map([
    ['/', 'dist/index.html'],
    ['/offline-worker.js', 'src/offline-worker.js'],
    ['/api/catalog', 'data/catalog.json'],
    ['/api/planning-windows', 'data/planning-windows.json'],
    ['/style.css', 'public/style.css'],
    ['/api/academic', 'data/academic.json'],
    ['/api/sources', 'data/sources.json'],
    ['/api/knowledge', 'data/shared-knowledge.json'],
    ['/api/programs', 'data/programs.json'],
    ['/api/source-report', 'data/source-report.json'],
    ['/api/observed-timetable', 'data/observed-timetable.json'],
]);
const mime = {
    '.svg': 'image/svg+xml',
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
};
export function createApplication({
    search = createLiveSearch(),
    directory = path.join(root, '.private'),
    adminPassword = process.env.SWBOT_ADMIN_PASSWORD,
} = {}) {
    let store;
    const app = http.createServer(async (req, res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Referrer-Policy', 'no-referrer');
        res.setHeader(
            'Content-Security-Policy',
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
        );
        const url = new URL(req.url, 'http://localhost');
        if (
            /^\/api\/(admin\/|ai|session|login|logout|register|state|grades|feedback)/.test(
                url.pathname,
            )
        ) {
            store ??= openStore(directory, adminPassword);
            return store.handle(req, res, url.pathname, ai);
        }
        if (url.pathname === '/api/search' && req.method === 'POST') {
            const json = (code, body) => {
                res.writeHead(code, {
                    'Content-Type': 'application/json; charset=utf-8',
                    'Cache-Control': 'no-store',
                });
                res.end(JSON.stringify(body));
            };
            const origin = req.headers.origin;
            if (
                req.headers['sec-fetch-site'] === 'cross-site' ||
                (origin &&
                    (() => {
                        try {
                            return new URL(origin).host !== req.headers.host;
                        } catch {
                            return true;
                        }
                    })())
            ) {
                json(403, { error: 'בקשה ממקור אחר אינה מותרת' });
                return;
            }
            if (!req.headers['content-type']?.startsWith('application/json')) {
                json(415, { error: 'נדרש גוף JSON' });
                return;
            }
            try {
                let size = 0;
                const chunks = [];
                for await (const chunk of req) {
                    size += chunk.length;
                    if (size > 8192) {
                        json(413, { error: 'הבקשה גדולה מדי' });
                        return;
                    }
                    chunks.push(chunk);
                }
                let body;
                try {
                    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
                } catch {
                    json(400, { error: 'JSON לא תקין' });
                    return;
                }
                if (
                    !body ||
                    typeof body.question !== 'string' ||
                    !body.question.trim() ||
                    body.question.length > 1000
                ) {
                    json(400, { error: 'נדרשת שאלה באורך עד 1000 תווים' });
                    return;
                }
                const shared = JSON.parse(
                    await readFile(path.join(root, 'data/shared-knowledge.json'), 'utf8'),
                );
                const sources = JSON.parse(
                    await readFile(path.join(root, 'data/sources.json'), 'utf8'),
                );
                let knowledge = shared;
                const scope = {};
                if (body.programId || body.entryYear) {
                    const registry = JSON.parse(
                        await readFile(path.join(root, 'data/programs.json'), 'utf8'),
                    );
                    const program = registry.programs.find((p) => p.id === body.programId);
                    if (!program?.entryYears.some((y) => y.year === body.entryYear)) {
                        json(400, { error: 'תואר או שנתון לא מוכרים' });
                        return;
                    }
                    const bundle = JSON.parse(
                        await readFile(
                            path.join(root, `data/programs/${program.id}/${body.entryYear}.json`),
                            'utf8',
                        ),
                    );
                    knowledge = combineKnowledge(
                        shared,
                        bundle.knowledge,
                        program.id,
                        body.entryYear,
                    );
                    scope.programId = program.id;
                    scope.entryYear = body.entryYear;
                }
                json(200, await search(body.question.trim(), knowledge, sources, scope));
            } catch {
                json(503, { error: 'החיפוש העדכני אינו זמין כרגע. המידע המקומי נשאר זמין.' });
            }
            return;
        }
        if (!['GET', 'HEAD'].includes(req.method)) {
            res.writeHead(405);
            res.end();
            return;
        }
        let file = routes.get(url.pathname);
        if (/^\/assets\/[a-zA-Z0-9_-]+\.(js|css|svg)$/.test(url.pathname))
            file = 'dist' + url.pathname;
        if (url.pathname === '/api/program-data') {
            try {
                const registry = JSON.parse(
                    await readFile(path.join(root, 'data/programs.json'), 'utf8'),
                );
                const program = registry.programs.find(
                    (p) => p.id === url.searchParams.get('program'),
                );
                const entry = program?.entryYears.find(
                    (y) => y.year === url.searchParams.get('year'),
                );
                if (entry && /^[a-z0-9-]+$/.test(program.id) && /^\d{4}-\d{4}$/.test(entry.year))
                    file = `data/programs/${program.id}/${entry.year}.json`;
            } catch {
                res.writeHead(500);
                res.end('Unable to read program registry');
                return;
            }
        }
        if (!file) {
            res.writeHead(404);
            res.end('Not found');
            return;
        }
        try {
            const body = await readFile(path.join(root, file));
            res.writeHead(200, {
                'Content-Type': mime[path.extname(file)],
                'Cache-Control': 'no-store',
            });
            res.end(req.method === 'HEAD' ? undefined : body);
        } catch {
            res.writeHead(500);
            res.end('Unable to read application data');
        }
    });
    app.on('close', () => store?.close());
    return app;
}
export const server = createApplication();
if (process.argv[1] === fileURLToPath(import.meta.url))
    server.listen(Number(process.env.PORT || 4173), process.env.HOST || '127.0.0.1', () =>
        console.log('Academic Assistant listening on port ' + (process.env.PORT || 4173)),
    );
