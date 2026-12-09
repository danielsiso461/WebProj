import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApplication } from '../backend/server.mjs';
import { createGeminiProvider } from '../backend/gemini.mjs';

const sourceUrl = 'https://w3.braude.ac.il/shnaton-26-27/bsc/software/';
const department = 'softwareEngineering';
const catalog = [{ code: '61741', curricula: [{
  department, name: 'מבוא למדעי המחשב', credits: 4, semester: 1, academicYear: '2026-2027',
  prerequisites: null, corequisites: null, verificationStatus: 'cached-official', sourceUrl,
}] }];
const request = { language: 'he', intent: 'overview', department, courseCodes: ['61741'] };

async function start(t, options) {
  const app = await createApplication({ catalog, ...options });
  await new Promise((resolve, reject) => {
    app.once('error', reject);
    app.listen(0, '127.0.0.1', resolve);
  });
  t.after(() => new Promise((resolve) => app.close(resolve)));
  const base = 'http://127.0.0.1:' + app.address().port;
  return {
    get: (path) => fetch(base + path),
    post: (body = request, headers = {}) => fetch(base + '/api/ai', {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body),
    }),
  };
}

function gemini(text, code = '61741') {
  return Response.json({ candidates: [{
    finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ answer: text, courseCodes: [code] }) }] },
  }] });
}

test('serves only public application assets, and the disabled endpoint leaves local mode available', async (t) => {
  const { get, post } = await start(t);
  const page = await get('/');
  assert.equal(page.status, 200);
  assert.match(await page.text(), /lang="he" dir="rtl"/);
  assert.equal((await get('/styles/swbot.css')).status, 200);
  const logo = await get('/assets/sw-bot-logo.svg');
  assert.equal(logo.status, 200);
  assert.equal(logo.headers.get('content-type'), 'image/svg+xml');
  assert.match(await logo.text(), /^<svg\b/);
  for (const path of ['/.env', '/.env.example', '/backend/gemini.mjs', '/package.json', '/js/%2e%2e/.env', '/api/ai']) {
    assert.ok([404, 405].includes((await get(path)).status), path);
  }
  const disabled = await post();
  assert.equal(disabled.status, 503);
  assert.deepEqual(await disabled.json(), { error: 'disabled' });
});

test('passes only canonical public fields to Gemini and returns Hebrew and Arabic answers with official citations', async (t) => {
  const answers = ['קורס מבוא בן ארבע נקודות זכות.', 'مساق تمهيدي بأربع ساعات معتمدة.'];
  const captured = [];
  const provider = createGeminiProvider({
    key: 'test-placeholder', model: 'gemini-test-model',
    fetchImpl: async (url, options) => {
      assert.match(url, /\/gemini-test-model:generateContent$/);
      assert.equal(options.headers['x-goog-api-key'], 'test-placeholder');
      assert.equal(options.redirect, 'error');
      assert.equal(options.signal.aborted, false);
      const body = JSON.parse(options.body);
      const input = JSON.parse(body.contents[0].parts[0].text);
      assert.deepEqual(input.records, [{
        code: '61741', name: 'מבוא למדעי המחשב', credits: 4, semester: 1, academicYear: '2026-2027',
        prerequisites: null, corequisites: null, sourceUrl,
      }]);
      assert.equal(body.generationConfig.maxOutputTokens, 400);
      captured.push(body.systemInstruction.parts[0].text);
      return gemini(answers[captured.length - 1]);
    },
  });
  const { post } = await start(t, { provider });
  for (const [index, language] of ['he', 'ar'].entries()) {
    const response = await post({ ...request, language });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { answer: answers[index], sources: [{ code: '61741', sourceUrl }] });
  }
  assert.match(captured[0], /Hebrew/);
  assert.match(captured[1], /Arabic/);
});

test('rejects arbitrary private fields, unsupported language, oversized body, cross-site requests, and ungrounded codes', async (t) => {
  let contacted = false;
  const { post } = await start(t, { provider: async () => { contacted = true; } });
  for (const input of [{ ...request, question: 'private' }, { ...request, studentId: 'private' },
    { ...request, language: 'fr' }, { ...request, intent: 'arbitrary' }, { ...request, courseCodes: ['bad-code'] }]) {
    assert.equal((await post(input)).status, 400);
  }
  assert.equal((await post({ ...request, language: 'a'.repeat(3000) })).status, 413);
  assert.equal((await post(request, { Origin: 'https://example.org' })).status, 403);
  assert.equal((await post(request, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await post({ ...request, courseCodes: ['999999'] })).status, 422);
  assert.equal((await post({ ...request, department: 'computerScience' })).status, 422);
  assert.equal(contacted, false);
});

test('quota pauses outbound calls and allows a later deliberate retry', async (t) => {
  let calls = 0;
  let time = 100;
  const provider = createGeminiProvider({ key: 'test-placeholder', fetchImpl: async () => {
    calls += 1;
    return calls === 1 ? new Response('', { status: 429 }) : gemini('Catalog record.');
  } });
  const { post } = await start(t, { provider, now: () => time });
  const throttled = await post();
  assert.equal(throttled.status, 429);
  assert.equal(throttled.headers.get('retry-after'), '60');
  assert.equal((await post()).status, 429);
  assert.equal(calls, 1);
  time += 60_000;
  assert.equal((await post()).status, 200);
  assert.equal(calls, 2);
});

test('times out, handles network and invalid responses, and rejects invented codes without a fallback provider', async (t) => {
  t.plan(4);
  const scenarios = [
    [504, async (_, { signal }) => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      throw signal.reason;
    }],
    [502, async () => { throw new TypeError('Network failure'); }],
    [502, async () => Response.json({ unexpected: true })],
    [502, async () => gemini('Unknown course 999999', '999999')],
  ];
  for (const [status, fetchImpl] of scenarios) {
    const provider = createGeminiProvider({ key: 'test-placeholder', fetchImpl, timeoutMs: 5 });
    const { post } = await start(t, { provider });
    t.assert.equal((await post()).status, status);
  }
});

test('limits concurrent and per-minute provider calls across browser sessions', async (t) => {
  let time = 10_000;
  const queued = [];
  const { post } = await start(t, {
    now: () => time,
    provider: () => new Promise((resolve) => queued.push(() => resolve({ answer: 'Catalog context.', courseCodes: ['61741'] }))),
  });
  const waitForCalls = async (count) => {
    const expires = Date.now() + 2000;
    while (queued.length < count && Date.now() < expires) await new Promise((resolve) => setTimeout(resolve, 5));
    assert.equal(queued.length, count);
  };
  const first = post();
  const second = post();
  await waitForCalls(2);
  assert.equal((await post()).status, 429);
  queued[0]();
  queued[1]();
  assert.equal((await first).status, 200);
  assert.equal((await second).status, 200);
  for (let count = 3; count <= 6; count += 1) {
    const call = post();
    await waitForCalls(count);
    queued[count - 1]();
    assert.equal((await call).status, 200);
  }
  assert.equal((await post()).status, 429);
  time += 60_000;
  const nextMinute = post();
  await waitForCalls(7);
  queued[6]();
  assert.equal((await nextMinute).status, 200);
});
