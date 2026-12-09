const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

function runtime(fetch) {
  const sandbox = vm.createContext({
    fetch, URL, AbortSignal, clearTimeout,
    document: { getElementById: () => null },
    localStorage: { getItem: () => null, setItem: () => {} },
  });
  sandbox.window = sandbox;
  for (const name of [
    'core/events.js', 'core/ui.js', 'DataAccess/catalog-data.js', 'DataAccess/offlineCache.js',
    'DataAccess/anonymous-activity.js', 'DataAccess/apiClient.js', 'Localization/app-messages.js',
    'Localization/chat-messages.js', 'Localization/course-names.js', 'Localization/recommendation-messages.js',
    'Localization/auth-messages.js', 'Localization/academic-messages.js',
    'Localization/translation-service.js', 'UserManagement/auth-service.js', 'Courses/recommendations.js',
    'ChatBot/chat-bot.js',
  ]) {
    vm.runInContext(readFileSync(join(__dirname, '..', 'js', name), 'utf8'), sandbox, { filename: name });
  }
  const app = sandbox.SWBOT;
  app.chat.ChatHistory = { render() {} };
  app.chat.ConversationFeedback = { render() {} };
  const fields = {
    '#chat-log': { classList: { add() {} } }, '#chat-form': {}, '#chat-ai': {},
    '#chat-ai-status': { isConnected: true, dataset: {} }, '#conversation-feedback': {},
  };
  const root = { contains: () => false, querySelectorAll: () => [], querySelector: (id) => fields[id] };
  assert.equal(app.user.Auth.login('student', 'Student123!').profile.role, 'student');
  return { app, root, fields, lastReply: () => app.cache.get().chat.at(-1) };
}

async function status({ app, root, fields }) {
  app.chat.Chat.render(root);
  await new Promise((resolve) => setImmediate(resolve));
  return fields['#chat-ai-status'].dataset.state;
}

test('local academic answers and follow-ups work with Gemini unconfigured', async () => {
  const requests = [];
  const chat = runtime(async (path) => {
    requests.push(path);
    return Response.json({ state: 'unconfigured' });
  });
  assert.equal(await status(chat), 'unconfigured');
  assert.equal(chat.fields['#chat-ai'].disabled, true);
  await chat.app.chat.Chat.send('אשמח להמלצה על קורסים לסמסטר 2');
  assert.equal(chat.lastReply().mode, 'local');
  assert.ok(chat.lastReply().reply.recommendations.length > 0);
  assert.ok(chat.lastReply().reply.recommendations.every(({ semester, sourceUrl }) =>
    semester === 2 && sourceUrl.startsWith('https://w3.braude.ac.il/')));
  await chat.app.chat.Chat.send('ומה לגבי 3?');
  assert.ok(chat.lastReply().reply.recommendations.length > 0);
  assert.ok(chat.lastReply().reply.recommendations.every(({ semester }) => semester === 3));
  assert.deepEqual(requests, ['/api/ai/status']);
});

test('the first opted-in turn omits context until there is academic history', async () => {
  const requests = [];
  const chat = runtime(async (path, options) => {
    if (path === '/api/ai/status') return Response.json({ state: 'untested' });
    requests.push({ path, body: JSON.parse(options.body) });
    if (path === '/api/ai/intent') {
      return Response.json({ interpretation: { intent: 'recommendations', semester: 2 } });
    }
    return Response.json({ answer: 'Mocked explanation', sources: [] });
  });
  await status(chat);
  chat.fields['#chat-ai'].onchange({ target: { checked: true } });
  await chat.app.chat.Chat.send('מה ההמשך המתאים לי?');
  assert.deepEqual(requests.map(({ path }) => path), ['/api/ai/intent', '/api/ai']);
  assert.equal(Object.hasOwn(requests[0].body, 'context'), false);
  assert.ok(chat.lastReply().reply.recommendations.length > 0);
  assert.equal(chat.lastReply().reply.params.semester, 2);
});

test('opt-in retains the conversation semester even if the interpreter suggests another', async () => {
  const requests = [];
  const chat = runtime(async (path, options) => {
    if (path === '/api/ai/status') return Response.json({ state: 'untested' });
    const body = JSON.parse(options.body);
    requests.push({ path, body });
    if (path === '/api/ai/intent') {
      return Response.json({ interpretation: { intent: 'recommendations', semester: 3 } });
    }
    return Response.json({ answer: 'Mocked explanation', sources: [] });
  });
  assert.equal(await status(chat), 'untested');
  await chat.app.chat.Chat.send('אשמח להמלצה על קורסים לסמסטר 2');
  assert.equal(requests.length, 0);
  chat.fields['#chat-ai'].onchange({ target: { checked: true } });
  await chat.app.chat.Chat.send('חושב על ההמשך, student, ١٠٠٠٠٠, me@example.org');
  assert.deepEqual(requests.map(({ path }) => path), ['/api/ai/intent', '/api/ai']);
  const [{ body: intent }, { body: explanation }] = requests;
  assert.equal(intent.consent, true);
  assert.equal(intent.context.semester, 2);
  assert.doesNotMatch(JSON.stringify(requests), /١٠٠٠٠٠|me@example\.org|\bstudent\b|אשמח להמלצה/);
  assert.equal(chat.lastReply().reply.params.semester, 2);
  assert.ok(explanation.courseCodes.length > 0);
  assert.ok(explanation.courseCodes.every((code) => chat.app.api.curriculum(code, 'softwareEngineering').semester === 2));
  assert.equal(chat.lastReply().aiInterpreted, undefined);
});

test('an interpretation failure retains the grounded local answer and restores input', async () => {
  const chat = runtime(async (path) => path === '/api/ai/status'
    ? Response.json({ state: 'unavailable' })
    : new Response(null, { status: 502 }));
  assert.equal(await status(chat), 'unavailable');
  chat.fields['#chat-ai'].onchange({ target: { checked: true } });
  await chat.app.chat.Chat.send('ما المساقات التي تنصحني بها في الفصل الدراسي القادم؟');
  assert.equal(chat.lastReply().mode, 'local');
  assert.equal(chat.lastReply().pending, false);
  assert.equal(chat.lastReply().aiUnavailable, true);
  assert.ok(chat.lastReply().reply.recommendations.length > 0);
});

test('a missing local status endpoint leaves Gemini disabled and the academic answer available', async () => {
  const calls = [];
  const chat = runtime(async (path) => {
    calls.push(path);
    return new Response(null, { status: 404 });
  });
  assert.equal(await status(chat), 'offline');
  assert.equal(chat.fields['#chat-ai'].disabled, true);
  await chat.app.chat.Chat.send('אילו קורסים יש בסמסטר 3?');
  assert.ok(chat.lastReply().reply.recommendations.length > 0);
  assert.deepEqual(calls, ['/api/ai/status']);
});


test('administrator manually chooses academic scope and shares the Gemini API without a student profile', async () => {
  const requests = [];
  const chat = runtime(async (path, options) => {
    if (path === '/api/ai/status') return Response.json({
      state: 'untested', provider: 'gemini', model: 'gemini-example',
      lastSuccess: null, lastError: { code: 'rate-limited', httpStatus: 429 }, fallback: true,
    });
    requests.push({ path, body: JSON.parse(options.body) });
    if (path === '/api/ai/intent') {
      return Response.json({ interpretation: { intent: 'recommendations', semester: 1 } });
    }
    return Response.json({ answer: 'Mocked explanation', sources: [] });
  });
  assert.equal(await status(chat), 'untested');
  assert.doesNotMatch(chat.root.innerHTML, /chat-ai-diagnostics/);

  const auth = chat.app.user.Auth;
  auth.logout();
  assert.equal(auth.login('admin', 'SWBotAdmin123!').profile.role, 'admin');
  chat.fields['#chat-scope-department'] = { value: 'softwareEngineering' };
  chat.fields['#chat-scope-semester'] = { value: '1' };
  chat.fields['#chat-ai-diagnostic-values'] = {};
  assert.equal(await status(chat), 'untested');
  assert.match(chat.root.innerHTML, /chat-ai-diagnostics/);
  assert.match(chat.fields['#chat-ai-diagnostic-values'].innerHTML, /gemini-example/);
  assert.match(chat.fields['#chat-ai-diagnostic-values'].innerHTML, /HTTP 429/);
  chat.fields['#chat-scope-department'].onchange();
  chat.fields['#chat-scope-semester'].onchange();
  chat.fields['#chat-ai'].onchange({ target: { checked: true } });

  await chat.app.chat.Chat.send('אשמח להמלצה על קורסים לסמסטר 2');
  assert.deepEqual(requests.map(({ path }) => path), ['/api/ai/intent', '/api/ai']);
  assert.ok(requests.every(({ body }) => body.department === 'softwareEngineering'));
  assert.equal(chat.lastReply().reply.params.semester, 2);
  assert.ok(chat.lastReply().reply.recommendations.every(({ semester, eligibility }) =>
    semester === 2 && eligibility === 'unknown'));
  assert.equal(auth.currentUser().department, undefined);
  assert.equal(auth.currentUser().semester, undefined);
});
