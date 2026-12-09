const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

function runtime() {
  const context = vm.createContext({ URL, console, clearTimeout, localStorage: { getItem: () => null, setItem: () => {} } });
  context.window = context;
  for (const file of [
    'core/events.js', 'core/ui.js', 'DataAccess/offlineCache.js', 'DataAccess/catalog-data.js',
    'DataAccess/apiClient.js', 'UserManagement/auth-service.js', 'Localization/course-names.js',
    'Localization/recommendation-messages.js', 'Localization/translation-service.js', 'Courses/recommendations.js',
  ]) {
    vm.runInContext(readFileSync(join(__dirname, '..', 'js', file), 'utf8'), context, { filename: file });
  }
  context.document = { getElementById() { return null; } };
  const app = context.SWBOT;
  return { app, auth: app.user.Auth, service: app.courses.Recommendations };
}

const verifiedSource = 'https://w3.braude.ac.il/shnaton-26-27/bsc/software/';
function row(code, overrides = {}) {
  return {
    course: { code },
    record: {
      semester: 2, elective: false, credits: 3, sourceUrl: verifiedSource,
      prerequisites: [], corequisites: [], ...overrides,
    },
  };
}

test('eligibility uses passed results and planned corequisites, with explicit unknowns', () => {
  const { service } = runtime();
  const rows = [
    row('10001', { prerequisites: ['54321'], corequisites: ['65432'] }),
    row('10002', { prerequisites: ['76543'] }),
    row('10003', { prerequisites: null }),
    row('10004', { prerequisites: ['65432'] }),
    row('10005', { prerequisites: ['98765'] }),
  ];
  const results = service.evaluate(rows, {
    semester: 2,
    progress: { 54321: 'passed', 76543: 'failed', 98765: 'completed' },
    planned: new Set(['65432', '98765']),
    gradeOnly: new Set(['76543']),
  });
  const result = Object.fromEntries(results.map((entry) => [entry.code, entry]));
  assert.equal(result['10001'].eligibility, 'eligible');
  assert.equal(result['10002'].eligibility, 'blocked');
  assert.equal(result['10002'].unmet.join(','), '76543');
  assert.equal(result['10003'].eligibility, 'unknown');
  assert.equal(result['10004'].eligibility, 'blocked');
  assert.equal(result['10005'].eligibility, 'unknown');
  assert.equal(result['10001'].availability, 'unverified');
  assert.equal(result['10001'].sourceUrl, verifiedSource);
});

test('uses semester, credit budget and explicit progress independently of other selections', () => {
  const { service } = runtime();
  const rows = [
    row('10001', { credits: 5 }),
    row('10002', { credits: 4 }),
    row('10003', { credits: 2 }),
    row('10004', { credits: 3, semester: 3 }),
    row('10005', { credits: 1 }),
    row('10006', { credits: 1 }),
    row('10007', { credits: null }),
  ];
  const results = service.evaluate(rows, {
    semester: 2,
    progress: { 10005: 'passed' },
    planned: new Set(['10001']),
    gradeOnly: new Set(['10006']),
    credits: 8,
  });
  assert.equal(results.map(({ code }) => code).join(','), '10003,10006,10007');
  assert.equal(results[1].gradeOnly, true);
  assert.equal(results[2].workloadUnknown, true);
});

test('matches Hebrew and Arabic requests against the appropriate verified curriculum without changing selections', () => {
  const { app, auth, service } = runtime();
  auth.login('student', 'Student123!');
  const before = Object.keys(app.cache.get().scheduleCourses).length;
  const hebrew = service.answer('אילו קורסים כדאי לי לקחת בסמסטר הבא?');
  const arabic = service.answer('ما المساقات التي تنصحني بها في الفصل الدراسي القادم؟');
  assert.ok(hebrew.recommendations.length);
  assert.equal(hebrew.recommendations.map(({ code }) => code).join(','), arabic.recommendations.map(({ code }) => code).join(','));
  assert.ok(hebrew.recommendations.every((entry) => entry.semester === 2 && entry.department === 'softwareEngineering' && entry.sourceUrl === verifiedSource));

  const comparison = service.answer('השוואה בין 61741 ו-61743');
  assert.equal(comparison.intent, 'comparison');
  assert.equal(service.contextCodes('untrusted text', comparison).join(','), '61741,61743');
  assert.equal(service.answer('מידע על קורס 61741').recommendations[0].code, '61741');
  assert.equal(Object.keys(app.cache.get().scheduleCourses).length, before);
  assert.deepEqual(Object.keys(app.cache.get().gradeCourses), []);
  assert.equal(auth.academics().progress['61739'], undefined);
});

test('uses private progress and preferences per account and asks about missing verified scope', () => {
  const { app, auth, service } = runtime();
  auth.login('student', 'Student123!');
  auth.updateCourseProgress('٦١٧٣٩', 'passed');
  auth.updateAcademicPreferences({ credits: '20', interest: 'בינה מלאכותית', curriculumYear: '2026-2027' });
  assert.equal(auth.academics().progress['61739'], 'passed');
  assert.equal(auth.academics().preferences.credits, 20);
  const hypothetical = service.answer('לא עברתי מערכות הפעלה, אילו קורסים עדיין פתוחים לי?');
  assert.equal(hypothetical.recommendationNotes.some(({ key }) => key === 'recommend.scenario'), true);
  assert.equal(auth.academics().progress['61739'], 'passed');
  app.cache.setLang('ar');
  assert.equal(auth.academics().preferences.interest, 'בינה מלאכותית');
  auth.logout();

  const second = {
    username: 'student.two', password: 'demo-pass', confirmPassword: 'demo-pass', name: 'Student Two',
    studentId: '98765', department: 'computerScience', year: 1, semester: 1,
  };
  assert.equal(auth.register(second).username, 'student.two');
  auth.login(second.username, second.password);
  assert.equal(auth.academics().progress['61739'], undefined);
  assert.equal(auth.academics().preferences.credits, null);
  const reply = service.answer('اوصني بمساقات للفصل القادم');
  assert.ok(reply.recommendations.length);
  assert.ok(reply.recommendations.every(({ department, semester }) => department === 'computerScience' && semester === 2));
  auth.updateAcademicPreferences({ credits: '', interest: '', curriculumYear: '2010-2011' });
  assert.equal(service.answer('ما المساقات التي تنصحني بها؟').key, 'recommend.noCatalog');
});
