const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

function runtime(storage = new Map()) {
  const context = vm.createContext({
    crypto: webcrypto,
    URL,
    clearTimeout,
    console,
    document: { getElementById: () => null, querySelectorAll: () => [], documentElement: {} },
    localStorage: { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
  });
  context.window = context;
  for (const file of [
    'core/events.js', 'core/ui.js', 'DataAccess/offlineCache.js', 'DataAccess/anonymous-activity.js',
    'DataAccess/apiClient.js', 'DataAccess/resource-store.js',
    'Localization/app-messages.js', 'Localization/content-messages.js', 'Localization/resource-management-messages.js',
    'Localization/translation-service.js', 'UserManagement/auth-service.js', 'Courses/recommendations.js',
    'ChatBot/chat-bot.js',
  ]) {
    vm.runInContext(readFileSync(join(__dirname, '..', 'js', file), 'utf8'), context, { filename: file });
  }
  const app = context.SWBOT;
  return { app, api: app.api, auth: app.user.Auth, storage };
}

const faq = {
  question: { he: 'איך מגישים בקשה לפטור?', ar: 'كيف أقدّم طلب إعفاء؟' },
  answer: { he: 'בקשה זו מוגשת למזכירות.', ar: 'يقدَّم هذا الطلب إلى السكرتارية.' },
  category: 'regulations',
  department: 'softwareEngineering',
  published: true,
};

const form = {
  title: { he: 'בקשת פטור', ar: 'طلب إعفاء' },
  description: { he: 'טופס להגשת בקשה לפטור.', ar: 'نموذج لتقديم طلب إعفاء.' },
  url: 'https://w3.braude.ac.il/forms/',
  category: 'forms',
  department: null,
  published: true,
};

test('FAQ mutations append and update only the chosen record and survive a fresh runtime', () => {
  const { api, auth, storage } = runtime();
  auth.login('admin', 'SWBotAdmin123!');
  const original = JSON.stringify(api.managedFAQs());
  const before = api.managedFAQs().length;
  const first = api.saveFAQ(faq);
  const second = api.saveFAQ({ ...faq, department: null, published: false });
  assert.notEqual(first.id, second.id);
  assert.equal(api.managedFAQs().length, before + 2);
  assert.equal(JSON.stringify(api.managedFAQs().slice(0, before)), original);
  assert.equal(api.saveFAQ({ ...faq, id: first.id, answer: { ...faq.answer, he: 'תשובה מעודכנת.' } }).id, first.id);
  assert.equal(api.managedFAQs().find(({ id }) => id === second.id).answer.he, faq.answer.he);
  auth.logout();

  const refreshed = runtime(storage);
  refreshed.auth.login('student', 'Student123!');
  assert.equal(refreshed.api.faq().find(({ id }) => id === first.id).a, 'תשובה מעודכנת.');
  assert.equal(refreshed.api.faq().some(({ id }) => id === second.id), false);
  refreshed.auth.logout();
  refreshed.auth.login('admin', 'SWBotAdmin123!');
  assert.equal(refreshed.api.deleteFAQ(first.id).id, first.id);
  assert.equal(refreshed.api.managedFAQs().length, before + 1);
  assert.ok(refreshed.api.managedFAQs().some(({ id }) => id === second.id));
});

test('FAQ visibility and mutation permissions apply to both Academic Resources and ChatBot', async () => {
  const { app, api, auth } = runtime();
  assert.equal(api.saveFAQ(faq).error, 'resources.permissionDenied');
  auth.login('admin', 'SWBotAdmin123!');
  const { id } = api.saveFAQ(faq);
  auth.logout();

  auth.register({
    username: 'cs-user', password: 'cs-demo', confirmPassword: 'cs-demo', name: 'CS Student',
    studentId: '100200', department: 'computerScience', year: 1, semester: 1,
  });
  auth.login('cs-user', 'cs-demo');
  assert.equal(api.faq().some((entry) => entry.id === id), false);
  assert.equal(api.managedFAQs().length, 0);
  assert.equal(api.publishFAQ(id, false).error, 'resources.permissionDenied');
  auth.logout();

  auth.login('student', 'Student123!');
  app.i18n.setLang('ar');
  assert.equal(api.faq().find((entry) => entry.id === id).q, faq.question.ar);
  await app.chat.Chat.send(faq.question.ar);
  assert.equal(app.cache.get().chat.at(-1).reply.faqAnswer.ar, faq.answer.ar);
  assert.equal(app.cache.get().chat.at(-1).mode, 'local');
  assert.equal(api.deleteFAQ(id).error, 'resources.permissionDenied');
});

test('forms preserve all samples, validate HTTPS links and expose published edits', () => {
  const { api, auth, storage } = runtime();
  auth.login('admin', 'SWBotAdmin123!');
  const before = api.managedForms().length;
  for (const url of ['javascript:alert(1)', 'data:text/plain,example', '//example.com/a', 'http://example.com', 'https://user:pass@example.com', 'https://example.com/a\nb', 'https://example.com\\@site.test']) {
    assert.equal(api.saveForm({ ...form, url }).error, 'resources.invalidUrl', url);
  }
  assert.equal(api.managedForms().length, before);
  const { id } = api.saveForm(form);
  assert.equal(api.managedForms().length, before + 1);
  assert.equal(api.saveForm({ ...form, id, url: 'https://example.com/example.pdf' }).id, id);

  const refreshed = runtime(storage);
  refreshed.auth.login('student', 'Student123!');
  assert.equal(refreshed.api.forms().find((entry) => entry.id === id).url, 'https://example.com/example.pdf');
  assert.equal(refreshed.api.deleteForm(id).error, 'resources.permissionDenied');
  auth.login('admin', 'SWBotAdmin123!');
  assert.equal(api.publishForm(id, false).id, id);
  assert.equal(refreshed.api.forms().some((entry) => entry.id === id), false);
  assert.equal(api.deleteForm(id).id, id);
  assert.equal(api.managedForms().length, before);
});

test('an empty initialized collection persists, and a damaged collection cannot be overwritten', () => {
  const { api, auth, storage } = runtime();
  auth.login('admin', 'SWBotAdmin123!');
  for (const { id } of api.managedFAQs()) api.deleteFAQ(id);
  const refreshed = runtime(storage);
  refreshed.auth.login('admin', 'SWBotAdmin123!');
  assert.equal(refreshed.api.managedFAQs().length, 0);
  assert.ok(refreshed.api.managedForms().length > 0);

  storage.set('swbot-admin-faq-v1', '{"unexpected":true}');
  assert.equal(refreshed.api.saveFAQ(faq).error, 'resources.storageError');
  assert.equal(storage.get('swbot-admin-faq-v1'), '{"unexpected":true}');
});
