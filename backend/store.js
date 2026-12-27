import { matchesFilter, statistics } from './statistics.js';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { randomBytes, randomUUID, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { catalog, academicProfile, scopedCourses, summarize, publicState } from './academics.js';
import { departments } from '../src/academic.js';
const derive = promisify(scrypt);
const digest = (value) => createHash('sha256').update(value).digest('hex');
const valid = (value, max = 100) =>
    typeof value === 'string' && value.trim() && value.length <= max;
function check(ok, status = 400, error = 'invalid') {
    if (!ok) throw Object.assign(Error(error), { status });
}
function validateRecord(b) {
    check(
        ['announcement', 'faq', 'form', 'document'].includes(b.kind) &&
            valid(b.title, 180) &&
            typeof b.text === 'string' &&
            b.text.length <= 5000,
    );
    check(!b.program || Object.hasOwn(departments, b.program));
    check(!b.date || Number.isFinite(Date.parse(b.date)));
    check(!b.url || (valid(b.url, 1500) && /^https:\/\//i.test(b.url)));
    if (b.kind === 'document')
        check(
            typeof b.file === 'string' &&
                b.file.startsWith('data:application/pdf;base64,JVBER') &&
                b.file.length < 2800000,
        );
    else check(!b.file);
    if (b.kind === 'form') check(b.url);
    if (b.kind === 'faq') check(valid(b.text, 5000));
}
export function openStore(directory, adminPassword) {
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    const db = new DatabaseSync(directory + '/app.sqlite');
    db.exec(`PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, username TEXT UNIQUE,salt TEXT,hash BLOB,state TEXT,version INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER,expires INTEGER);
 CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY,value TEXT);
 CREATE TABLE IF NOT EXISTS feedback(uid INTEGER,target TEXT,value TEXT,PRIMARY KEY(uid,target));
 CREATE TABLE IF NOT EXISTS events(kind TEXT, time INTEGER);`);
    const run = (sql, ...params) => db.prepare(sql).run(...params);
    const one = (sql, ...params) => db.prepare(sql).get(...params);
    const list = (table) =>
        db
            .prepare('SELECT value FROM ' + table)
            .all()
            .map((r) => JSON.parse(r.value));
    const event = (kind) => run('INSERT INTO events VALUES(?,?)', kind, Date.now());
    const attempts = new Map();
    async function handle(req, res, path, ai) {
        const send = (data, status = 200) => {
            res.writeHead(status, {
                'Content-Type': 'application/json',
                'Cache-Control': 'no-store',
            });
            res.end(JSON.stringify(data));
        };
        try {
            check(
                !req.headers.origin || new URL(req.headers.origin).host === req.headers.host,
                403,
            );
            check(req.headers['sec-fetch-site'] !== 'cross-site', 403);
            const token = digest(
                req.headers.cookie?.match(/(?:^|; *)sw=([a-f0-9]{64})/)?.[1] || '',
            );
            const session = one(
                'SELECT uid FROM sessions WHERE token=? AND expires>?',
                token,
                Date.now(),
            );
            const uid = session?.uid,
                admin = uid === 0 && Boolean(adminPassword);
            const cookie = (value, age) =>
                res.setHeader(
                    'Set-Cookie',
                    `sw=${value}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${age}${process.env.COOKIE_SECURE === '1' ? '; Secure' : ''}`,
                );
            const revision = (version) => '"' + digest(token + ':' + version) + '"';
            const login = (id) => {
                const key = randomBytes(32).toString('hex');
                run('DELETE FROM sessions WHERE token=? OR expires<=?', token, Date.now());
                run('INSERT INTO sessions VALUES(?,?,?)', digest(key), id, Date.now() + 604800000);
                cookie(key, 604800);
                event('login');
                send({ ok: true });
            };
            if (path.startsWith('/api/admin/')) check(admin, 403, 'denied');
            if (path.startsWith('/api/ai') || path === '/api/admin/catalog-refresh') {
                check(uid || admin, 401, 'login');
                return ai.emit('request', req, res);
            }
            if (path === '/api/admin/statistics' && req.method === 'GET') {
                const filters = Object.fromEntries(
                    new URL(req.url, 'http://localhost').searchParams,
                );
                const feedback = list('feedback').filter((f) => matchesFilter(f, filters));
                return send({ charts: statistics(db, feedback, filters), feedback });
            }
            if (path === '/api/session' && req.method === 'GET') {
                if (!uid && !admin) return send(null);
                const user = admin
                    ? { username: 'admin', role: 'Admin' }
                    : one('SELECT username,state,version FROM users WHERE id=?', uid);
                if (!admin) {
                    user.role = 'Student';
                    const source = catalog();
                    user.state = publicState(JSON.parse(user.state), source);
                    user.summary = summarize(user.state, source);
                    user.revision = revision(user.version);
                }
                const records = list('records').filter(
                    (r) =>
                        admin ||
                        ((!r.program || r.program === user.state.profile.program) &&
                            (r.kind !== 'announcement' ||
                                (r.published && (!r.date || Date.parse(r.date) <= Date.now())))),
                );
                const feedback = admin
                    ? list('feedback')
                    : db
                          .prepare('SELECT value FROM feedback WHERE uid=?')
                          .all(uid)
                          .map((r) => JSON.parse(r.value));
                const stats = admin
                    ? db.prepare('SELECT kind,count(*) AS count FROM events GROUP BY kind').all()
                    : [];
                return send({
                    ...user,
                    records,
                    feedback,
                    stats,
                    charts: admin ? statistics(db, feedback) : undefined,
                });
            }
            check(
                req.method === 'POST' &&
                    req.headers['content-type']?.startsWith('application/json'),
                405,
            );
            const chunks = [];
            let size = 0;
            for await (const chunk of req) {
                size += chunk.length;
                check(size <= 3000000, 413);
                chunks.push(chunk);
            }
            const b = JSON.parse(Buffer.concat(chunks).toString());
            check(b && typeof b === 'object');
            if (path === '/api/logout') {
                run('DELETE FROM sessions WHERE token=?', token);
                cookie('', 0);
                return send({ ok: true });
            }
            if (path === '/api/register' || path === '/api/login') {
                const ip = req.socket.remoteAddress;
                const recent = (attempts.get(ip) || []).filter((t) => Date.now() - t < 60000);
                check(recent.length < 20, 429, 'limit');
                attempts.set(ip, [...recent, Date.now()]);
                check(valid(b.username, 64) && valid(b.password, 128));
                const name = b.username.trim().toLowerCase();
                if (path === '/api/register') {
                    check(
                        name !== 'admin' &&
                            /^[\p{L}0-9_.-]{3,64}$/u.test(name) &&
                            b.password.length >= 8,
                    );
                    const state = {
                        profile: academicProfile({ program: b.program }, catalog()),
                        studies: {},
                        chats: [],
                    };
                    const salt = randomBytes(16).toString('hex');
                    const hash = await derive(b.password, salt, 64);
                    check(!one('SELECT id FROM users WHERE username=?', name), 409, 'duplicate');
                    const id = run(
                        'INSERT INTO users(username,salt,hash,state) VALUES(?,?,?,?)',
                        name,
                        salt,
                        hash,
                        JSON.stringify(state),
                    ).lastInsertRowid;
                    event('register');
                    return login(id);
                }
                if (name === 'admin') {
                    check(
                        adminPassword?.length >= 12 &&
                            timingSafeEqual(
                                Buffer.from(digest(b.password)),
                                Buffer.from(digest(adminPassword)),
                            ),
                        401,
                        'credentials',
                    );
                    return login(0);
                }
                const u = one('SELECT * FROM users WHERE username=?', name);
                const hash = await derive(b.password, u?.salt || 'unknown', 64);
                check(u && timingSafeEqual(hash, u.hash), 401, 'credentials');
                return login(u.id);
            }
            check(uid || admin, 401, 'login');
            if (path === '/api/state' || path === '/api/grades') {
                check(!admin, 403);
                const current = one('SELECT username,version,state FROM users WHERE id=?', uid);
                check(req.headers['if-match'] === revision(current.version), 409, 'stale');
                const data = JSON.parse(current.state);
                const source = catalog();
                const program = data.profile.program;
                const action = path === '/api/grades' ? 'grades' : b.action;
                if (action === 'profile') {
                    data.profile = academicProfile(b.profile, source);
                } else {
                    check(Object.hasOwn(departments, program));
                    const courses = scopedCourses(source, data.profile);
                    const study = (data.studies[program] ??= {});
                    if ((action === 'chat' || action === 'shortlist') && b.pick) {
                        const { courseId, remove } = b.pick;
                        check(
                            typeof remove === 'boolean' && courses.some((c) => c.id === courseId),
                        );
                        const picks = new Set(study.shortlist || []);
                        if (remove) picks.delete(courseId);
                        else picks.add(courseId);
                        study.shortlist = [...picks];
                    }
                    if (path === '/api/grades') {
                        check(Object.keys(b).every((k) => ['courseId', 'score'].includes(k)));
                        check(typeof b.courseId === 'string' && /^\d{4,8}$/.test(b.courseId));
                        study.grades ??= {};
                        if (b.score === null) {
                            check(Object.hasOwn(study.grades, b.courseId));
                            delete study.grades[b.courseId];
                        } else {
                            check(
                                courses.some((c) => c.id === b.courseId && c.credits > 0) &&
                                    Number.isFinite(b.score) &&
                                    b.score >= 0 &&
                                    b.score <= 100,
                            );
                            study.grades[b.courseId] = { score: b.score };
                        }
                    } else if (action === 'progress') {
                        check(
                            b.progress &&
                                typeof b.progress === 'object' &&
                                Object.entries(b.progress).every(
                                    ([id, v]) =>
                                        courses.some((c) => c.id === id) &&
                                        ['pending', 'completed', 'failed'].includes(v),
                                ),
                        );
                        study.progress = b.progress;
                    } else if (action === 'schedule') {
                        check(
                            b.plans &&
                                Object.entries(b.plans).every(
                                    ([term, rows]) =>
                                        /^[1-4]-[12]$/.test(term) &&
                                        Array.isArray(rows) &&
                                        rows.every(
                                            (g) => valid(g.courseId) && Array.isArray(g.meetings),
                                        ),
                                ),
                        );
                        // Meeting drafts are personal. Their credit values must always come from the catalog.
                        for (const rows of Object.values(b.plans))
                            for (const row of rows) delete row.credits;
                        study.plans = b.plans;
                    } else if (action === 'chat') {
                        check(Array.isArray(b.chats));
                        data.chats = [
                            ...b.chats.filter((c) => c.program === program),
                            ...data.chats.filter((c) => c.program !== program),
                        ];
                    } else check(action === 'shortlist' && b.pick);
                }
                check(
                    data.chats.every(
                        (c) =>
                            valid(c?.id) &&
                            valid(c.program) &&
                            Array.isArray(c.messages) &&
                            c.messages.length &&
                            c.messages.every(
                                (m) =>
                                    valid(m?.date) &&
                                    (!m.topic ||
                                        ['courses', 'faq', 'recommendations'].includes(m.topic)) &&
                                    (!m.mode ||
                                        ['official search', 'Gemini', 'local answer'].includes(
                                            m.mode,
                                        )) &&
                                    valid(m.question, 500) &&
                                    Array.isArray(m.sources) &&
                                    m.sources.every(
                                        (s) => typeof s.url === 'string' && /^https:/.test(s.url),
                                    ),
                            ),
                    ),
                );
                check(
                    run(
                        'UPDATE users SET state=?,version=version+1 WHERE id=? AND version=? AND username=?',
                        JSON.stringify(data),
                        uid,
                        current.version,
                        current.username,
                    ).changes,
                    409,
                    'stale',
                );
                if (['profile', 'grades', 'schedule', 'chat', 'progress'].includes(action))
                    event(action);
                return send({
                    version: current.version + 1,
                    revision: revision(current.version + 1),
                    state: publicState(data, source),
                    summary: summarize(data, source),
                });
            }
            if (path === '/api/feedback') {
                check(
                    !admin &&
                        valid(b.target) &&
                        Number.isInteger(b.score) &&
                        [1, 2, 3, 4, 5, -1].includes(b.score) &&
                        typeof b.comment === 'string' &&
                        b.comment.length <= 1000,
                );
                const chats = JSON.parse(
                    one('SELECT state FROM users WHERE id=?', uid).state,
                ).chats;
                const chat = chats.find(
                    (c) => c.id === b.target || c.messages.some((m) => m.id === b.target),
                );
                check(chat);
                const whole = chat.id === b.target;
                const message = whole
                    ? chat.messages.at(-1)
                    : chat.messages.find((m) => m.id === b.target);
                check(
                    whole
                        ? b.score > 0
                        : Math.abs(b.score) === 1 &&
                              chats.some((c) => c.messages.some((m) => m.id === b.target)),
                );
                run(
                    'INSERT OR REPLACE INTO feedback VALUES(?,?,?)',
                    uid,
                    b.target,
                    JSON.stringify({
                        target: b.target,
                        program: chat.program,
                        topic: message.topic,
                        mode: message.mode,
                        kind: whole ? 'chat' : 'answer',
                        score: b.score,
                        comment: b.comment,
                        date: new Date().toISOString(),
                    }),
                );
                event('feedback');
                return send({ ok: true });
            }
            if (path === '/api/admin/records') {
                if (b.remove) run('DELETE FROM records WHERE id=?', b.remove);
                else {
                    validateRecord(b);
                    const id = b.id || randomUUID();
                    check(valid(id));
                    run(
                        'INSERT OR REPLACE INTO records VALUES(?,?)',
                        id,
                        JSON.stringify({ ...b, id }),
                    );
                }
                event('publish');
                return send({ ok: true });
            }
            send({}, 404);
        } catch (e) {
            send({ error: e.status ? e.message : 'invalid' }, e.status || 400);
        }
    }
    return { handle, close: () => db.close() };
}
