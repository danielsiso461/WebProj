const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const STORE = 'swbot-admin-announcements-v1';

function app(storage = new Map()) {
  const context = vm.createContext({
    console,
    crypto: webcrypto,
    clearTimeout,
    document: { documentElement: {}, getElementById: () => null, querySelectorAll: () => [] },
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
  });
  context.window = context;
  vm.runInContext(`
    const RealDate = Date;
    Date = class FrozenDate extends RealDate {
      constructor(...args) { super(...(args.length ? args : ['2026-12-09T22:30:00Z'])); }
      static now() { return new Date().valueOf(); }
    };
  `, context);
  for (const file of [
    'core/events.js', 'core/ui.js', 'DataAccess/apiClient.js', 'DataAccess/offlineCache.js',
    'DataAccess/announcement-store.js', 'UserManagement/auth-service.js',
    'Localization/app-messages.js', 'Localization/content-messages.js', 'Localization/announcement-messages.js',
    'Localization/translation-service.js', 'Announcements/announcement-item.js',
  ]) {
    vm.runInContext(readFileSync(join(__dirname, '..', 'js', file), 'utf8'), context, { filename: file });
  }
  return { ...context.SWBOT, auth: context.SWBOT.user.Auth, storage };
}

function announcement(overrides = {}) {
  return {
    translations: { he: { title: 'בדיקה', body: 'הודעת בדיקה' }, ar: { title: 'عنوان', body: 'اختبار' } },
    category: 'academic', department: 'softwareEngineering', publicationDate: '2026-12-10',
    expirationDate: '', priority: 'high', status: 'draft', ...overrides,
  };
}

test('legacy edited samples and authored announcements migrate once and survive new CRUD operations', () => {
  const legacy = [
    { id: 'a1', title: 'Edited demo', body: 'Original text', date: '2026-09-01', category: 'הרשמה' },
    { id: 'legacy-1', title: 'Legacy bulletin', body: 'Authored content', date: '2025-01-01', category: 'general' },
  ];
  const storage = new Map([['swbot-v2', JSON.stringify({ lang: 'he', announcements: legacy })]]);
  const { api, auth } = app(storage);
  auth.login('admin', 'SWBotAdmin123!');
  const original = JSON.stringify(api.managedAnnouncements());
  const id = api.saveAnnouncement(announcement()).id;
  assert.ok(id);
  assert.equal(JSON.stringify(api.managedAnnouncements().filter((item) => item.id !== id)), original);
  assert.equal(api.managedAnnouncements().find((item) => item.id === 'a1').original.title, 'Edited demo');
  assert.equal(api.managedAnnouncements().find((item) => item.id === 'legacy-1').original.body, 'Authored content');

  const refreshed = app(storage);
  refreshed.auth.login('admin', 'SWBotAdmin123!');
  assert.equal(refreshed.api.managedAnnouncements().find((item) => item.id === id).status, 'draft');
  assert.equal(refreshed.api.removeAnnouncement('a1').id, 'a1');
  assert.equal(refreshed.api.removeAnnouncement(id).id, id);
  const later = app(storage);
  later.auth.login('admin', 'SWBotAdmin123!');
  assert.equal(later.api.managedAnnouncements().some((item) => item.id === id || item.id === 'a1'), false);
  assert.deepEqual(JSON.parse(storage.get('swbot-v2')).announcements, legacy);
});

test('draft, scheduled, expired, and other-department bulletins stay out of student readers', () => {
  const { api, auth } = app();
  assert.equal(api.announcementToday(), '2026-12-10');
  auth.login('admin', 'SWBotAdmin123!');
  const primary = api.saveAnnouncement(announcement()).id;
  const future = api.saveAnnouncement(announcement({ publicationDate: '2026-12-11', status: 'published' })).id;
  const expired = api.saveAnnouncement(announcement({ publicationDate: '2026-11-01', expirationDate: '2026-12-09', status: 'published' })).id;
  const general = api.saveAnnouncement(announcement({ department: 'all', expirationDate: '2026-12-10', status: 'published' })).id;
  const other = api.saveAnnouncement(announcement({ department: 'informationSystems', status: 'published' })).id;
  const status = (id) => api.announcementStatus(api.managedAnnouncements().find((item) => item.id === id));
  assert.equal(status(primary), 'draft');
  assert.equal(status(future), 'scheduled');
  assert.equal(status(expired), 'expired');
  assert.equal(status(general), 'active');
  assert.ok(api.setAnnouncementPublished(primary, true).id);
  assert.equal(status(primary), 'active');
  const edited = announcement({ translations: { he: { title: 'עודכן', body: 'תוכן חדש' } }, status: 'published' });
  assert.equal(api.saveAnnouncement(edited, primary).id, primary);

  auth.logout();
  auth.login('student', 'Student123!');
  const ids = () => Array.from(api.visibleAnnouncements(), ({ id }) => id);
  assert.ok(ids().includes(primary));
  assert.ok(ids().includes(general));
  for (const id of [future, expired, other]) assert.ok(!ids().includes(id));
  assert.equal(api.visibleAnnouncements().find((item) => item.id === primary).translations.he.title, 'עודכן');

  auth.logout();
  const account = {
    name: 'Student', username: 'test.is', studentId: '123456', department: 'informationSystems', year: 1, semester: 1,
    password: 'test-pass', confirmPassword: 'test-pass',
  };
  assert.equal(auth.register(account).username, account.username);
  auth.login(account.username, account.password);
  assert.ok(ids().includes(other));
  assert.ok(ids().includes(general));
  assert.ok(!ids().includes(primary));

  auth.logout();
  auth.login('admin', 'SWBotAdmin123!');
  assert.equal(api.setAnnouncementPublished(primary, false).id, primary);
  auth.logout();
  auth.login('student', 'Student123!');
  assert.ok(!ids().includes(primary));
});

test('publication settings are validated and only administrators can mutate the collection', () => {
  const { api, auth, storage } = app();
  auth.login('admin', 'SWBotAdmin123!');
  const original = api.managedAnnouncements().length;
  assert.equal(api.saveAnnouncement(announcement({ translations: {} })).errors.content, 'announcement.contentRequired');
  assert.equal(api.saveAnnouncement(announcement({ publicationDate: '2026-02-31' })).errors.publicationDate, 'announcement.invalidDate');
  assert.equal(api.saveAnnouncement(announcement({ expirationDate: '2026-12-09' })).errors.expirationDate, 'announcement.invalidExpiration');
  assert.equal(api.saveAnnouncement(announcement({ category: undefined })).errors.category, 'announcement.invalidCategory');
  assert.equal(api.saveAnnouncement(announcement({ department: 'invalid' })).errors.department, 'announcement.invalidDepartment');
  assert.equal(api.managedAnnouncements().length, original);
  const id = api.saveAnnouncement(announcement()).id;
  const snapshot = storage.get(STORE);
  auth.logout();
  auth.login('student', 'Student123!');
  assert.equal(api.managedAnnouncements().length, 0);
  assert.equal(api.saveAnnouncement(announcement()).error, 'auth.error.denied');
  assert.equal(api.setAnnouncementPublished(id, true).error, 'auth.error.denied');
  assert.equal(api.removeAnnouncement(id).error, 'auth.error.denied');
  assert.equal(storage.get(STORE), snapshot);

  auth.logout();
  auth.login('admin', 'SWBotAdmin123!');
  storage.set(STORE, '{"invalid":"content"}');
  assert.equal(api.saveAnnouncement(announcement()).error, 'app.storageError');
  assert.equal(storage.get(STORE), '{"invalid":"content"}');
});

test('readers show authored Arabic when available and identify untranslated Hebrew otherwise', () => {
  const { announcements, api, i18n, auth } = app();
  auth.login('admin', 'SWBotAdmin123!');
  const bilingual = api.saveAnnouncement(announcement()).id;
  const hebrew = api.saveAnnouncement(announcement({ translations: { he: { title: 'עברית', body: 'תוכן' } } })).id;
  const display = (id) => announcements.AnnouncementItem.display(api.managedAnnouncements().find((item) => item.id === id));
  i18n.setLang('ar');
  assert.equal(display(bilingual).title, 'عنوان');
  assert.equal(display(hebrew).title, 'עברית');
  assert.equal(display(hebrew).language, 'he');
  assert.equal(display(hebrew).source, i18n.t('announcement.original'));
});
