import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createApplication } from '../server.js';
// Deterministic transport fixture. No calls to the college or Gemini.
const directory = await mkdtemp(path.join(tmpdir(), 'swbot-test-'));
const server = createApplication({
    directory,
    adminPassword: 'test-password-admin',
    search: async () => ({
        cached: false,
        notice: 'Synthetic transport fixture for browser verification only.',
        results: [
            {
                url: 'https://w3.braude.ac.il/forms/',
                title: 'מקור לבדיקת הממשק',
                status: 'accessed',
                httpStatus: 200,
                retrievedAt: '2026-11-05T10:00:00Z',
                passages: ['קטע סינתטי לבדיקת הצגת מקורות בלבד.'],
                links: [],
            },
        ],
    }),
});
const dir = await mkdtemp(path.join(tmpdir(), 'braude-browser-'));
let chrome, ws, vite;
const pending = new Map();
let seq = 0;
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
try {
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    let base = 'http://127.0.0.1:' + server.address().port;
    if (process.argv.includes('--dev')) {
        const { createServer } = await import('vite');
        vite = await createServer({
            server: {
                host: '127.0.0.1',
                port: 5188,
                proxy: { '/api': { target: base, changeOrigin: false } },
            },
        });
        await vite.listen();
        base = 'http://127.0.0.1:' + vite.httpServer.address().port;
    }
    chrome = spawn(
        process.env.CHROMIUM || 'chromium',
        [
            '--headless',
            '--no-sandbox',
            '--disable-gpu',
            '--disable-dev-shm-usage',
            '--remote-debugging-port=0',
            '--user-data-dir=' + dir,
            'about:blank',
        ],
        { stdio: 'ignore' },
    );
    chrome.on('error', (e) => console.error(e.message));
    let port;
    for (let i = 0; i < 100; i++) {
        try {
            port = (await readFile(path.join(dir, 'DevToolsActivePort'), 'utf8')).split('\n')[0];
            break;
        } catch {
            await delay(100);
        }
    }
    if (!port) throw Error('Chromium debugging endpoint did not start');
    const tabs = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
    ws = new WebSocket(tabs[0].webSocketDebuggerUrl);
    await new Promise((r, j) => {
        ws.onopen = r;
        ws.onerror = j;
    });
    ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.id && pending.has(m.id)) {
            const { resolve, reject, timer } = pending.get(m.id);
            clearTimeout(timer);
            pending.delete(m.id);
            m.error ? reject(Error(m.error.message)) : resolve(m.result);
        }
    };
    const call = (method, params = {}) =>
        new Promise((resolve, reject) => {
            const id = ++seq;
            const timer = setTimeout(() => {
                pending.delete(id);
                reject(Error('CDP timeout ' + method));
            }, 10000);
            pending.set(id, { resolve, reject, timer });
            ws.send(JSON.stringify({ id, method, params }));
        });
    const evaluate = async (expression) => {
        const r = await call('Runtime.evaluate', {
            expression,
            awaitPromise: true,
            returnByValue: true,
        });
        if (r.exceptionDetails) throw Error(JSON.stringify(r.exceptionDetails));
        return r.result.value;
    };
    const errors = [];
    ws.addEventListener('message', (e) => {
        const { method, params } = JSON.parse(e.data);
        if (
            method === 'Runtime.exceptionThrown' ||
            (method === 'Runtime.consoleAPICalled' && ['warning', 'error'].includes(params.type))
        )
            errors.push(params);
    });
    await call('Runtime.enable');
    await call('Page.navigate', { url: base });
    async function wait(expression) {
        for (let i = 0; i < 80; i++) {
            if (await evaluate('Boolean(' + expression + ')')) return;
            await delay(65);
        }
        throw Error(
            expression +
                ' ' +
                (await evaluate('document.body.innerText.slice(0,500)')) +
                JSON.stringify(errors).slice(0, 450),
        );
    }
    const click = (s) => evaluate('document.querySelector(' + JSON.stringify(s) + ').click()');
    async function fill(selector, value) {
        await evaluate(
            `{const el=document.querySelector(${JSON.stringify(selector)}); Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,${JSON.stringify(value)});el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}))}`,
        );
    }
    const route = async (name) => {
        await evaluate(`location.hash='/${name}'`);
        await wait(`document.querySelector('main')?.dataset.route==='${name}'`);
        await delay(80);
    };
    const view = 'main>div:not([hidden]) ';
    await wait('document.querySelector(\'a[href="#/register"]\')');
    assert.equal(await evaluate('document.documentElement.dir'), 'rtl');
    await route('register');
    assert.equal(
        await evaluate("document.querySelectorAll('form [name=program] option').length"),
        3,
    );
    assert.deepEqual(
        await evaluate("Array.from(document.querySelectorAll('form input'),x=>x.name)"),
        ['username', 'password', 'confirm'],
    );

    for (const [name, value] of Object.entries({
        username: 'testuser',
        password: 'test-only-111',
        confirm: 'test-only-111',
    }))
        await fill('[name=' + name + ']', value);
    await fill('header select', 'en');
    await wait("document.documentElement.dir==='ltr'");
    assert.equal(await evaluate("document.querySelector('[name=username]').value"), 'testuser');
    await click('form button');
    await wait(
        "document.querySelector('main')?.dataset.route==='home' && document.body.innerText.includes('testuser')",
    );
    await route('courses');
    await wait("document.body.innerText.includes('61741')");
    await fill(view + 'select', 'bsc3-software');
    await wait("document.body.innerText.includes('65001')");
    await route('grades');
    await fill(view + 'select', '11063');
    await wait("document.querySelector('input[name=score]').disabled");
    await fill(view + 'select', '61741');
    await wait("document.querySelector('[data-credits]').textContent==='4'");
    assert.equal(
        await evaluate("document.querySelectorAll('main>div:not([hidden]) input').length"),
        1,
    );

    await fill(view + 'input[name=score]', '0');
    await click(view + 'form button');
    await wait("document.querySelector('output').textContent==='0.00'");
    await call('Page.reload');
    await wait("document.querySelector('output')?.textContent==='0.00'");
    await route('chat');
    await fill('.chat-composer input', '61741 <img src=x onerror=alert(1)>');
    await click('.chat-composer button');
    await wait("document.querySelector('.chat-transcript article a')");
    assert.equal(await evaluate("document.querySelector('.chat-transcript img')"), null);
    await click('.chat-transcript article > details > summary');
    await click('.chat-transcript article > details button');
    await wait(
        "document.querySelector('.chat-transcript article > details button[aria-pressed=true]')",
    );
    await click('.chat-composer > label:last-child input');
    await fill('.chat-composer input', 'forms');
    await click('.chat-composer button');
    await wait("document.body.innerText.includes('קטע סינתטי')");
    await route('resources');
    await fill(view + 'input[type=search]', '61741');
    await wait(
        "document.querySelector('main>div:not([hidden]) details')?.textContent.includes('61741')",
    );
    await route('schedule');
    await wait("document.body.innerText.includes('No verified groups')");
    const pair = await evaluate(
        `(async()=>{const {observed}=await(await fetch('/api/program-data?program=bsc-software&year=2026-2027')).json();for(const [i,a] of observed.sections.entries())for(const [j,b] of observed.sections.entries())if(a.courseId!==b.courseId&&a.semester===b.semester&&a.meetings.some(x=>b.meetings.some(y=>x.day===y.day&&x.start<y.end&&y.start<x.end)))return [i,j]})()`,
    );
    for (const i of pair)
        await evaluate(
            `document.querySelectorAll('main>div:not([hidden]) details input')[${i}].click()`,
        );
    await wait("document.querySelector('details [role=alert]')");
    const today = new Date().toISOString().slice(0, 10);
    const year = Number(today.slice(0, 4));
    const source = 'https://example.org/synthetic-test';
    const synthetic = {
        schemaVersion: 1,
        programId: 'bsc-software',
        curriculumYear: '2026-2027',
        status: 'verified',
        sourceUrl: source,
        verifiedAt: today,
        timetable: {
            status: 'demonstration',
            academicYear: '2026-2027',
            semester: 1,
            sourceUrl: source,
            validFrom: `${year}-01-01`,
            validUntil: `${year}-12-31`,
        },
        courses: [
            {
                id: 'TEST-ONLY',
                name: 'Synthetic UI fixture',
                year: 1,
                semester: 1,
                sourceUrl: source,
                prerequisites: [],
                groups: [
                    {
                        id: 'TEST-GROUP',
                        sourceUrl: source,
                        verifiedAt: today,
                        meetings: [{ day: 0, start: '09:00', end: '10:00' }],
                    },
                ],
            },
        ],
    };
    synthetic.curriculumYear = synthetic.timetable.academicYear = '2026-2027';
    await evaluate(
        `{const transfer=new DataTransfer();transfer.items.add(new File([${JSON.stringify(JSON.stringify(synthetic))}],'test.json',{type:'application/json'}));const input=document.querySelector('input[type=file]');input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}))}`,
    );
    await wait("document.body.innerText.includes('Synthetic UI fixture')");
    await click(view + 'label.row input');
    await click(view + 'section:nth-of-type(2) button:last-of-type');
    await wait("document.body.innerText.includes('TEST-GROUP 09:00')");
    await click(view + 'section:nth-of-type(2) button:last-child');
    await wait("document.querySelector('.printable')?.textContent.includes('TEST-GROUP')");
    const pdf = await call('Page.printToPDF', { printBackground: true });
    assert.ok(pdf.data.startsWith('JVBER') && pdf.data.length > 1000);
    await route('profile');
    await fill(view + '.row select', 'completed');
    await wait("document.querySelector('.notice')?.textContent.includes('Saved')");
    await fill('header select', 'ar');
    await wait("document.documentElement.dir==='rtl'");
    await call('Emulation.setDeviceMetricsOverride', {
        width: 390,
        height: 844,
        deviceScaleFactor: 1,
        mobile: true,
    });
    await route('home');
    assert.equal(await evaluate('document.documentElement.scrollWidth<=window.innerWidth'), true);
    await click('header .header-actions button');
    await wait("document.querySelector('[name=username]')");
    await fill('[name=username]', 'admin');
    await fill('[name=password]', 'test-password-admin');
    await click('form button:last-of-type');
    await wait("document.querySelectorAll('canvas').length===8");
    await wait("document.querySelector('a[download$=\"png\"]')?.href.startsWith('data:image/png')");
    assert.equal(
        await evaluate(
            "document.querySelector('a[download$=\"csv\"]').href.startsWith('data:text/csv')",
        ),
        true,
    );
    const report = await call('Page.printToPDF', { printBackground: true });
    assert.ok(report.data.startsWith('JVBER'));
    await click('main .links button:nth-child(2)');
    await wait("document.querySelector('main section>button')");
    await delay(150);
    await click('main section>button');
    await fill('input[name=title]', 'Admin FAQ');
    await fill('textarea', 'Academic answer');
    await click('main section form button');
    await wait("document.body.innerText.includes('Academic answer')");
    await click('main section>button');
    await fill('main section form select', 'document');
    await fill('input[name=title]', 'Academic PDF');
    await evaluate(
        `{const transfer=new DataTransfer();transfer.items.add(new File([Uint8Array.from(atob('${pdf.data}'),x=>x.charCodeAt(0))],'plan.pdf',{type:'application/pdf'}));const input=document.querySelector('input[type=file]');input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}))}`,
    );
    await click('main section form button');
    await wait("document.body.innerText.includes('Academic PDF')");
    await click('main .links button:nth-child(5)');
    await wait("document.querySelectorAll('main section .ui-surface details').length===117");
    await click('main .links button:nth-child(6)');
    await wait("document.querySelector('.chat-composer input')");
    await fill('.chat-composer input', 'אשמח להמלצה על קורסים לסמסטר 2');
    await click('.chat-composer button');
    await wait("document.querySelector('.chat-transcript article .chat-recommendation')");
    if (!vite) {
        await evaluate('navigator.serviceWorker.ready.then(()=>true)');
        await call('Network.enable');
        await call('Network.emulateNetworkConditions', {
            offline: true,
            latency: 0,
            downloadThroughput: 0,
            uploadThroughput: 0,
        });
        await call('Page.reload');
        await wait(
            "document.querySelector('main')?.dataset.route==='courses'&&document.body.innerText.includes('61741')",
        );
        assert.equal(await evaluate("document.querySelectorAll('canvas').length"), 0);
    }
    assert.deepEqual(errors, []);
    console.log('React browser smoke passed');
} finally {
    ws?.close();
    await vite?.close();
    chrome?.kill('SIGTERM');
    await new Promise((r) => server.close(r));
    await delay(200);
    for (const folder of [directory, dir])
        await rm(folder, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
}
