import { DatabaseSync } from 'node:sqlite';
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
        const revisions = [];
        return async (path, body, status = 200) => {
            const revision = revisions[body?.version];
            if (revision) {
                const { owner, version, ...payload } = body;
                body = payload;
            }
            const r = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
                method: body ? 'POST' : 'GET',
                headers: {
                    cookie,
                    'Content-Type': 'application/json',
                    ...(revision ? { 'If-Match': revision } : {}),
                },
                body: JSON.stringify(body),
            });
            assert.equal(r.status, status, path);
            if (r.headers.has('set-cookie')) {
                const value = r.headers.get('set-cookie');
                assert.match(value, /HttpOnly.*SameSite=Strict/);
                cookie = value.split(';')[0];
            }
            const result = await r.json();
            if (result?.revision) revisions[result.version] = result.revision;
            return result;
        };
    }
    const a = client(),
        b = client(),
        admin = client();
    const password = 'only-test-1234';
    const form = {
        username: 'first',
        program: 'bsc-software',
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
    await a('register', { username: 'outsider', program: 'bsc-civil', password }, 400);
    await a('register', form);
    const db = new DatabaseSync(join(directory, 'app.sqlite'));
    const account = db.prepare("SELECT * FROM users WHERE username='first'").get();
    assert.equal(account.student, undefined);
    assert.equal(JSON.parse(account.state).profile.name, undefined);
    assert.equal(account.state.includes(form.student), false);
    db.close();
    await b('register', form, 409);
    await b('login', { username: 'first', password: 'bad' }, 401);
    await b('register', { ...form, username: 'second', student: '987654321' });
    const user = await a('session');
    assert.equal(user.role, 'Student');
    await a('admin/catalog-refresh', {}, 403);
    await a('admin/records', {}, 403);
    assert.ok(!('student' in user) && !('name' in user.state.profile));
    const first = { owner: 'first', version: 0 };
    const grade = { ...first, courseId: '61741', score: 0 };
    await a('grades', { ...grade, credits: 10 }, 400);
    await a('grades', { ...grade, courseId: '65001' }, 400);
    await a('grades', { ...grade, courseId: '11063' }, 400);
    await a('grades', { ...grade, score: 101 }, 400);
    await a('state', { ...first, action: 'grades', state: { studies: {} } }, 400);
    const saved = await a('grades', grade);
    assert.deepEqual(saved.summary, { average: '0.00', total: 4 });
    await a('grades', grade, 409);
    const second = await a('grades', { ...first, version: 1, courseId: '11004', score: 90 });
    assert.deepEqual(second.summary, { average: '50.00', total: 9 });
    const edit = await a('grades', { ...grade, version: 2, score: 90 });
    assert.equal(edit.summary.average, '90.00');
    const removed = await a('grades', { ...grade, version: 3, score: null });
    assert.equal(removed.summary.total, 5);
    await a('state', {
        ...first,
        version: 4,
        action: 'profile',
        profile: { ...form.profile, entryYear: '2026-2027' },
    });
    await a('state', { ...first, version: 5, action: 'progress', progress: { 61741: 'failed' } });
    await a('state', {
        ...first,
        version: 6,
        action: 'schedule',
        plans: {
            '1-1': [{ courseId: '61741', meetings: [{ day: 1, start: '10:00', end: '11:00' }] }],
        },
    });
    const { state } = await a('state', {
        ...first,
        version: 7,
        action: 'chat',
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
    });
    assert.equal(state.studies['bsc-software'].grades['11004'].score, 90);
    assert.equal(state.profile.year, 1);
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
    const legacy = new DatabaseSync(join(directory, 'app.sqlite'));
    legacy.exec('ALTER TABLE users ADD COLUMN student TEXT');
    const old = structuredClone(state);
    old.profile.name = 'Retired Field';
    old.studies['bsc-software'].grades['11004'].credits = 888;
    legacy
        .prepare("UPDATE users SET student=?,state=? WHERE username='first'")
        .run(form.student, JSON.stringify(old));
    legacy.close();
    await start();
    const migrated = await a('session');
    assert.equal(migrated.summary.total, 5);
    assert.equal(migrated.student, undefined);
    assert.equal(migrated.state.profile.name, undefined);
    await b('login', { username: form.student, password }, 401);

    assert.deepEqual((await a('session')).state, state);
    assert.equal((await b('session')).state.chats.length, 0);
    assert.equal((await b('session')).records.length, 4);
    assert.equal((await b('session')).feedback.length, 0);
    const dashboard = await admin('session');
    await b('admin/statistics', undefined, 403);
    assert.deepEqual((await admin('admin/statistics?program=bsc-software2')).charts.date, {});
    assert.equal((await admin('admin/statistics?program=bsc-software')).feedback.length, 2);
    assert.equal(dashboard.feedback.length, 2);
    assert.equal(dashboard.records.length, 5);
    await admin('admin/records', { ...dashboard.records[0], title: 'edited' });
    assert.ok((await a('session')).records.some((r) => r.title === 'edited'));
    await admin('admin/records', { remove: dashboard.records[0].id });
    assert.equal((await b('session')).records.length, 3);
    await admin('admin/records', {
        kind: 'announcement',
        title: 'Only CS',
        text: 'internal',
        published: true,
        program: 'bsc3-software',
    });
    assert.ok(!(await a('session')).records.some((r) => r.title === 'Only CS'));
    let version = migrated.version;
    for (const program of ['bsc-software2', 'bsc3-software']) {
        const changed = await a('state', {
            version: version++,
            action: 'profile',
            profile: { program },
        });
        assert.equal(changed.summary.total, 0);
        assert.equal(
            (await a('session')).records.some((r) => r.title === 'Only CS'),
            program === 'bsc3-software',
        );
        await a('grades', { version, courseId: '11129', score: 95 }, 400);
    }
    await a('state', { version, action: 'profile', profile: state.profile });
    await a('logout', {});
    assert.equal(await a('session'), null);
    await a('login', { username: form.username, password });
    assert.deepEqual((await a('session')).state, state);
    assert.equal((await a('session')).feedback.length, 2);
    assert.equal((await readFile(join(directory, 'app.sqlite'))).includes(password), false);
});
