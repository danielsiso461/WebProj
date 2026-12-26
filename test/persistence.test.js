import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApplication } from '../server.js';
import { average, available } from '../src/academic.js';
test('weighted average includes zero and prerequisite status matters', () => {
    assert.equal(average({ a: { score: 0, credits: 4 }, b: { score: 90, credits: 2 } }), '30.00');
    const term = { year: 2, semester: 1 };
    const courses = [{ ...term, id: 'b', prerequisites: ['a'] }];
    assert.equal(available(courses, term, { progress: { a: 'failed' } }).length, 0);
    assert.equal(available(courses, term, { progress: { a: 'completed' } }).length, 1);
});
test('sessions, personal data and shared records survive a server restart with role isolation', async (t) => {
    const directory = await mkdtemp(join(tmpdir(), 'sw-test-'));
    const adminPassword = 'long-test-only-password';
    let server;
    async function start() {
        server = createApplication({ directory, adminPassword });
        await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    }
    async function stop() {
        await new Promise((resolve) => server.close(resolve));
    }
    await start();
    t.after(async () => {
        await stop();
        await rm(directory, { recursive: true, force: true });
    });
    function client() {
        let cookie = '';
        return async (path, body, status = 200) => {
            const r = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
                method: body ? 'POST' : 'GET',
                headers: { cookie, 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });
            assert.equal(r.status, status, path);
            if (r.headers.has('set-cookie')) {
                const value = r.headers.get('set-cookie');
                assert.match(value, /HttpOnly.*SameSite=Strict/);
                cookie = value.split(';')[0];
            }
            return r.json();
        };
    }
    const a = client(),
        b = client(),
        admin = client();
    const password = 'only-test-1234';
    const form = {
        username: 'first',
        password,
        confirm: password,
        role: 'Admin',
        student: '123456789',
        profile: {
            program: 'bsc-software',
            year: 1,
            semester: 1,
            preferences: 'morning',
            name: 'First',
        },
    };
    await a('register', form);
    await b('register', form, 409);
    await b('login', { username: 'first', password: 'bad' }, 401);
    await b('register', { ...form, username: 'second', student: '987654321' });
    const user = await a('session');
    assert.equal(user.role, 'Student');
    await a('admin/catalog-refresh', {}, 403);
    await a('admin/records', {}, 403);
    const state = {
        ...user.state,
        studies: {
            'bsc-software': {
                grades: { x: { score: 0, credits: 3 } },
                plans: { '1-1': [] },
                progress: { x: 'failed' },
            },
        },
        chats: [
            {
                id: 'c',
                program: form.profile.program,
                messages: [
                    {
                        id: 'm',
                        date: new Date().toISOString(),
                        question: 'q',
                        text: 'answer',
                        sources: [],
                    },
                ],
            },
        ],
    };
    await a('state', { state, version: 0, owner: 'first' });
    await a('state', { state, version: 0, owner: 'first' }, 409);
    await a('feedback', { target: 'm', score: -1, comment: 'review' });
    await a('feedback', { target: 'c', score: 4, comment: '' });
    await b('feedback', { target: 'm', score: 1, comment: '' }, 400);
    await admin('login', { username: 'admin', password: adminPassword });
    for (const kind of ['announcement', 'faq', 'form', 'document'])
        await admin('admin/records', {
            kind,
            title: kind,
            text: 'content',
            url: 'https://example.org',
            published: true,
            ...(kind === 'document' ? { file: 'data:application/pdf;base64,JVBERi0xLjQ=' } : {}),
        });
    await admin('admin/records', {
        kind: 'announcement',
        title: 'future',
        text: 'x',
        published: true,
        date: '2099-01-01',
    });
    await stop();
    await start();
    assert.deepEqual((await a('session')).state, state);
    assert.equal((await b('session')).state.chats.length, 0);
    assert.equal((await b('session')).records.length, 4);
    assert.equal((await b('session')).feedback.length, 0);
    const dashboard = await admin('session');
    assert.equal(dashboard.feedback.length, 2);
    assert.equal(dashboard.records.length, 5);
    await admin('admin/records', { ...dashboard.records[0], title: 'edited' });
    assert.ok((await a('session')).records.some((r) => r.title === 'edited'));
    await admin('admin/records', { remove: dashboard.records[0].id });
    assert.equal((await b('session')).records.length, 3);
    await a('logout', {});
    assert.equal(await a('session'), null);
    await a('login', { username: form.student, password });
    assert.deepEqual((await a('session')).state, state);
    assert.equal((await a('session')).feedback.length, 2);
    assert.equal((await readFile(join(directory, 'app.sqlite'))).includes(password), false);
});
