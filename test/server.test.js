import { test, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { server } from '../server.js';
let base;
before(async () => {
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    base = 'http://127.0.0.1:' + server.address().port;
});
after(() => new Promise((r) => server.close(r)));
test('serves RTL page, modules and actual local data', async () => {
    const page = await fetch(base, { signal: AbortSignal.timeout(5000) });
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /lang="he" dir="rtl"/);
    const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)];
    assert.ok(assets.length >= 3);
    for (const [, path] of assets) assert.equal((await fetch(base + path)).status, 200);
    assert.match(page.headers.get('content-security-policy'), /script-src 'self'/);
    for (const path of [
        '/api/catalog',
        '/api/academic',
        '/api/sources',
        '/api/knowledge',
        '/api/programs',
        '/api/source-report',
    ])
        assert.equal((await fetch(base + path, { signal: AbortSignal.timeout(5000) })).status, 200);
    const d = await (
        await fetch(base + '/api/academic', { signal: AbortSignal.timeout(5000) })
    ).json();
    assert.equal(d.courses.length, 44);
});
test('does not expose files or accept writes', async () => {
    for (const path of [
        '/.private/app.sqlite',
        '/.env',
        '/backend/store.js',
        '/package.json',
        '/.git/config',
        '/data/sources.json',
        '/unknown',
    ])
        assert.equal((await fetch(base + path, { signal: AbortSignal.timeout(5000) })).status, 404);
    assert.equal(
        (await fetch(base, { method: 'POST', body: 'secret', signal: AbortSignal.timeout(5000) }))
            .status,
        405,
    );
});
test('serves scoped program datasets and rejects unregistered paths', async () => {
    const registry = await (await fetch(base + '/api/programs')).json();
    for (const p of registry.programs) {
        const r = await fetch(
            base + '/api/program-data?' + new URLSearchParams({ program: p.id, year: '2026-2027' }),
        );
        assert.equal(r.status, 200);
        assert.equal((await r.json()).programId, p.id);
    }
    for (const query of [
        'program=../../server&year=2026-2027',
        'program=unknown&year=2026-2027',
        'program=bsc-software&year=2025-2026',
    ])
        assert.equal((await fetch(base + '/api/program-data?' + query)).status, 404);
});
