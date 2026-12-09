const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

function runtime(storage = new Map()) {
  const context = vm.createContext({
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
  });
  context.window = context;
  for (const file of ['core/events.js', 'DataAccess/offlineCache.js', 'UserManagement/auth-service.js']) {
    vm.runInContext(readFileSync(join(__dirname, '..', 'js', file), 'utf8'), context, { filename: file });
  }
  return { auth: context.SWBOT.user.Auth, cache: context.SWBOT.cache, storage };
}

const account = {
  name: 'Test Student',
  username: 'test.student',
  studentId: '١٢٣٤٥٦',
  department: 'computerScience',
  year: 2,
  semester: 3,
  password: 'Test-pass-2026',
  confirmPassword: 'Test-pass-2026',
};

test('legacy cached admin and unrelated private state grant no access', () => {
  const storage = new Map([['swbot-v2', JSON.stringify({
    lang: 'ar',
    announcements: [{ id: 'one' }],
    user: { username: 'admin', role: 'admin' },
    chat: [{ text: 'other account' }],
    picks: { 61741: '1' },
  })]]);
  const { auth, cache } = runtime(storage);
  assert.equal(auth.currentUser(), null);
  assert.equal(auth.canAccess('admin'), false);
  assert.equal(auth.canAccess('admin/reports'), false);
  assert.equal(auth.canAccess('courses'), false);
  assert.equal(auth.canAccess('register'), true);
  assert.equal(cache.get().chat.length, 0);
  assert.equal(Object.keys(cache.get().scheduleCourses).length, 0);
  assert.equal(Object.keys(cache.get().gradeCourses).length, 0);
  assert.deepEqual(JSON.parse(storage.get('swbot-v2')), {
    lang: 'ar',
    announcements: [{ id: 'one' }],
  });
});

test('unified login rejects arbitrary credentials and requires the admin password', () => {
  const { auth } = runtime();
  assert.equal(auth.login(' Admin ', 'Student123!').error, 'auth.error.credentials');
  assert.equal(auth.login('someone', 'anything').error, 'auth.error.credentials');
  assert.equal(auth.currentUser(), null);
  assert.equal(auth.login('ADMIN', 'SWBotAdmin123!').profile.role, 'admin');
  assert.equal(auth.canAccess('admin'), true);
  assert.equal(auth.canAccess('admin/academic'), true);
  assert.equal(auth.canAccess('admin/feedback'), true);
  auth.logout();
  assert.equal(auth.canAccess('admin'), false);
  assert.equal(auth.canAccess('admin/reports'), false);
});

test('registration detects invalid and normalized duplicate identities', () => {
  const { auth } = runtime();
  assert.equal(auth.register({ ...account, name: '' }).error, 'auth.error.required');
  assert.equal(auth.register({ ...account, username: ' ＡＤＭＩＮ ' }).error, 'auth.error.reserved');
  assert.equal(auth.register({ ...account, username: 'invalid name' }).error, 'auth.error.username');
  assert.equal(auth.register({ ...account, studentId: '12a' }).error, 'auth.error.studentId');
  assert.equal(auth.register({ ...account, password: 'short' }).error, 'auth.error.passwordLength');
  assert.equal(auth.register({ ...account, confirmPassword: 'mismatch' }).error, 'auth.error.passwordMatch');
  assert.equal(auth.register({ ...account, role: 'admin' }).username, account.username);
  assert.equal(auth.register({ ...account, username: ' TEST.STUDENT ' }).error, 'auth.error.duplicate');
  assert.equal(auth.currentUser(), null);
  assert.equal(auth.login(account.username, 'wrong').error, 'auth.error.credentials');
  const { profile } = auth.login(' Test.Student ', account.password);
  assert.equal(profile.role, 'student');
  assert.equal(profile.studentId, '123456');
  assert.equal(profile.department, 'computerScience');
  assert.equal(profile.year, 2);
  assert.equal(profile.semester, 3);
  assert.equal(auth.canAccess('admin'), false);
  assert.equal(auth.canAccess('admin/reports'), false);
  assert.equal(auth.canAccess('schedule'), true);
  assert.equal(Object.hasOwn(profile, 'password'), false);

  const updated = auth.updateProfile({ name: 'Updated', studentId: '123456', year: 3, semester: 5, role: 'admin', department: 'informationSystems' }).profile;
  assert.equal(updated.name, 'Updated');
  assert.equal(updated.department, 'computerScience');
  assert.equal(updated.role, 'student');
  assert.equal(updated.semester, 5);
});

test('private course, grade, and chat state are isolated and expire on refresh', () => {
  const { auth, cache, storage } = runtime();
  assert.equal(auth.register(account).username, account.username);
  auth.login(account.username, account.password);
  cache.update((state) => {
    state.scheduleCourses['61741'] = { groupIds: ['1'], manualMeetings: [] };
    state.gradeCourses['61741'] = { grade: 94 };
    state.chat.push({ role: 'user', text: 'First account chat' });
  });
  cache.setLang('ar');
  auth.logout();
  auth.login('student', 'Student123!');
  assert.equal(cache.get().chat.length, 0);
  assert.equal(cache.get().gradeCourses['61741'], undefined);
  assert.equal(cache.get().scheduleCourses['61741'], undefined);
  auth.logout();
  auth.login(account.username, account.password);
  assert.equal(cache.get().chat[0].text, 'First account chat');
  assert.equal(cache.get().gradeCourses['61741'].grade, 94);
  assert.equal(cache.get().scheduleCourses['61741'].groupIds[0], '1');
  assert.equal(cache.get().lang, 'ar');
  assert.deepEqual(JSON.parse(storage.get('swbot-v2')), { lang: 'ar', announcements: [] });
  const refreshed = runtime(storage);
  assert.equal(refreshed.cache.get().lang, 'ar');
  assert.equal(refreshed.auth.currentUser(), null);
  assert.equal(refreshed.auth.login(account.username, account.password).error, 'auth.error.credentials');
});
