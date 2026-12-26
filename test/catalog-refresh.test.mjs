import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApplication } from '../backend/server.mjs';

const token = 'fixed_fixture_only_admin_refresh_token';
const department = 'softwareEngineering';
const route = '/api/admin/catalog-refresh';
const record = (name) => [
    {
        code: '61741',
        curricula: [
            {
                department,
                name,
                semester: 1,
                credits: 4,
                academicYear: '2026-2027',
                sourceUrl: 'https://w3.braude.ac.il/shnaton-26-27/bsc/software/',
                verificationStatus: 'cached-official',
                retrievedAt: '2026-11-05',
            },
        ],
    },
];

async function start(t, options) {
    const app = await createApplication({ catalog: record('Cached catalog'), ...options });
    app.listen(0, '127.0.0.1');
    await once(app, 'listening');
    t.after(() => new Promise((resolve) => app.close(resolve)));
    const base = 'http://127.0.0.1:' + app.address().port;
    return {
        base,
        status: () => fetch(base + route),
        refresh: ({ headers = {}, body = { department } } = {}) =>
            fetch(base + route, {
                method: 'POST',
                headers: {
                    Origin: base,
                    Authorization: 'Bearer ' + token,
                    'Content-Type': 'application/json',
                    ...headers,
                },
                body: JSON.stringify(body),
            }),
        explain: () =>
            fetch(base + '/api/ai', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    language: 'en',
                    intent: 'overview',
                    department,
                    courseCodes: ['61741'],
                }),
            }),
    };
}

test('operator refresh is off by default', async (t) => {
    const app = await start(t, {});
    assert.deepEqual(await (await app.status()).json(), { available: false });
    const response = await app.refresh();
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: 'disabled' });
});

test('refresh requires the local origin, a separate operator credential, and an exact program request', async (t) => {
    let calls = 0;
    const app = await start(t, {
        catalogRefreshToken: token,
        refreshCatalog: async () => {
            calls += 1;
        },
    });
    assert.deepEqual(await (await app.status()).json(), { available: true });
    for (const [options, status, error] of [
        [{ headers: { Origin: 'http://another.example' } }, 403, 'origin'],
        [{ headers: { Origin: '' } }, 403, 'origin'],
        [{ headers: { 'Sec-Fetch-Site': 'cross-site' } }, 403, 'origin'],
        [
            { headers: { Authorization: 'Bearer wrong_value_for_catalog_refresh' } },
            403,
            'credential',
        ],
        [{ headers: { 'Content-Type': 'text/plain' } }, 415, 'invalid'],
        [{ body: { department: 'notAProgram' } }, 400, 'invalid'],
        [{ body: { department, url: 'https://example.org' } }, 400, 'invalid'],
        [{ body: { department, notes: 'x'.repeat(512) } }, 413, 'invalid'],
    ]) {
        const response = await app.refresh(options);
        assert.equal(response.status, status);
        assert.deepEqual(await response.json(), { error });
    }
    assert.equal(calls, 0);
});

test('a successful refresh returns the new snapshot, updates AI grounding, and limits concurrent requests', async (t) => {
    let begin;
    let finish;
    const begun = new Promise((resolve) => {
        begin = resolve;
    });
    const pending = new Promise((resolve) => {
        finish = resolve;
    });
    const snapshot = {
        department,
        count: 1,
        retrievedAt: '2026-12-09T12:00:00Z',
        catalog: record('Refreshed catalog'),
        programs: [{ department, academicYear: '2026-2027' }],
    };
    const app = await start(t, {
        catalogRefreshToken: token,
        refreshCatalog: async (selected, apply, { signal }) => {
            assert.equal(selected, department);
            assert.equal(apply, true);
            assert.equal(signal.aborted, false);
            begin();
            await pending;
            return snapshot;
        },
        provider: async ({ records }) => ({ answer: records[0].name, courseCodes: ['61741'] }),
    });
    const operation = app.refresh();
    await begun;
    try {
        const busy = await app.refresh();
        assert.equal(busy.status, 429);
        assert.deepEqual(await busy.json(), { error: 'busy' });
    } finally {
        finish();
    }
    const response = await operation;
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), snapshot);
    assert.equal((await (await app.explain()).json()).answer, 'Refreshed catalog');
    assert.equal((await app.refresh()).status, 429);
});

test('a failed refresh preserves the previous grounding and sanitizes provider errors', async (t) => {
    const app = await start(t, {
        catalogRefreshToken: token,
        refreshCatalog: async () => {
            throw Error('Internal connection details');
        },
        provider: async ({ records }) => ({ answer: records[0].name, courseCodes: ['61741'] }),
    });
    const response = await app.refresh();
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), { error: 'refresh' });
    assert.equal((await (await app.explain()).json()).answer, 'Cached catalog');
});

test('browser refresh confirms a private administrator password and accepts all programs', async (t) => {
    const password = 'fixed_fixture_only_catalog_admin_password';
    const snapshot = { department: 'all', catalog: record('All programs refreshed'), count: 3 };
    let requests = 0;
    const app = await start(t, {
        catalogRefreshPassword: password,
        refreshCatalog: async (scope) => {
            requests += 1;
            assert.equal(scope, 'all');
            return snapshot;
        },
    });
    assert.deepEqual(await (await app.status()).json(), { available: true, webAvailable: true });
    for (const invalid of [undefined, token, 'SWBotAdmin123!']) {
        const response = await app.refresh({
            headers: { Authorization: '' },
            body: { department: 'all', password: invalid },
        });
        assert.equal(response.status, 403);
    }
    assert.equal(requests, 0);
    const response = await app.refresh({
        headers: { Authorization: '' },
        body: { department: 'all', password },
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), snapshot);
    assert.equal(requests, 1);
});
