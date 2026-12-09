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
  assert.equal(results.map(({ code }) => code).join(','), '10003,10006');
  assert.equal(results[1].gradeOnly, true);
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

test('recognizes the reported Hebrew message and equivalent multilingual semester formulations', () => {
  const { auth, service } = runtime();
  auth.login('student', 'Student123!');
  const messages = [
    ['אשמח להמלצה על קורסים לסמסטר 2', 2],
    ['תמליץ לי על קורסים לסמסטר השני', 2],
    ['איזה קורסים כדאי לי לקחת בסמסטר הבא?', 2],
    ['אילו קורסים יש בסמסטר 3?', 3],
    ['תמליץ לי על קורסים', 1],
    ['מה יש בסמסטר 3?', 3],
    ['קורסים בסמסטר: \u2066٢\u2069', 2],
    ['أرغب في توصية بمساقات للفصل الدراسي الثاني', 2],
    ['اقترح علي مساقات للفصل ٣', 3],
    ['أي المساقات تنصح في الفصل القادم؟', 2],
    ['Show me courses for the second semester.', 2],
  ];
  for (const [question, semester] of messages) {
    const reply = service.answer(question);
    assert.equal(reply?.key, 'recommend.plan', question);
    assert.ok(reply.recommendations.length > 0, question);
    assert.ok(reply.recommendations.every((course) => course.semester === semester &&
      course.department === 'softwareEngineering' && course.sourceUrl === verifiedSource), question);
  }
  assert.equal(service.answer('מה ההבדל בין קורס חובה לקורס בחירה?'), null);
  assert.equal(service.answer('ما الفرق بين المساق الإجباري والمساق الاختياري؟'), null);
  assert.equal(service.answer('What is the difference between required and elective courses?'), null);
});

test('interprets prerequisites, workload and missing required courses in Hebrew and Arabic', () => {
  const { auth, service } = runtime();
  auth.login('student', 'Student123!');
  for (const question of ['מה דרישות הקדם של מבני נתונים?', 'ما المتطلبات السابقة لمساق هياكل البيانات؟']) {
    const reply = service.answer(question);
    assert.equal(reply.key, 'recommend.course', question);
    assert.equal(reply.intent, 'prerequisites');
    assert.equal(reply.recommendations[0].code, '61739');
  }
  for (const question of ['אני רוצה לקחת עד 20 נקודות זכות', 'أريد أن أسجل حتى ٢٠ ساعة معتمدة']) {
    const reply = service.answer(question);
    assert.equal(reply.key, 'recommend.plan', question);
    assert.equal(reply.conversation.credits, 20);
    assert.ok(reply.recommendationNotes.some(({ key, params }) => key === 'recommend.workload' && params.credits === 20));
  }
  for (const question of ['אילו קורסי חובה חסרים לי?', 'ما المساقات الإلزامية المتبقية؟']) {
    const reply = service.answer(question);
    assert.equal(reply.key, 'recommend.requiredPlan', question);
    assert.ok(reply.recommendations.every((course) => course.elective === false), question);
  }
});

test('uses a bounded academic context for workload, semester, course and scenario follow-ups', () => {
  const { auth, service } = runtime();
  auth.login('student', 'Student123!');
  const history = [];
  const ask = (text) => {
    const reply = service.answer(text, history);
    history.push({ role: 'user', text }, { role: 'bot', reply });
    return reply;
  };
  assert.equal(ask('אשמח להמלצה על קורסים לסמסטר 2').conversation.semester, 2);
  const budget = ask('ומה עד 20 נקודות זכות?');
  assert.equal(budget.conversation.semester, 2);
  assert.equal(budget.conversation.credits, 20);
  const later = ask('ומה בסמסטר 4?');
  assert.equal(later.conversation.semester, 4);
  assert.equal(later.conversation.credits, 20);
  const required = ask('ואילו מהם חובה?');
  assert.equal(required.conversation.courseType, 'required');
  assert.equal(required.conversation.semester, 4);

  const unresolved = ask('לא עברתי קורס מסוים, מה אני יכולה ללמוד?');
  assert.equal(unresolved.key, 'recommend.askFailedCourse');
  assert.equal(unresolved.conversation.awaiting, 'course');
  const scenario = ask('מבני נתונים');
  assert.equal(scenario.conversation.scenario.result, 'failed');
  assert.equal(scenario.conversation.scenario.courseCode, '61739');
  assert.ok(scenario.recommendationNotes.some(({ key }) => key === 'recommend.scenario'));
  assert.equal(auth.academics().progress['61739'], undefined);
  assert.ok(!JSON.stringify(service.conversationContext(history)).includes('מבני נתונים'));

  const filtered = service.answer('لم أنجح في مساق معين، ما المساقات التي يمكنني دراستها؟');
  assert.equal(filtered.key, 'recommend.askFailedCourse');
  const next = service.answer('هياكل البيانات', [{ role: 'bot', reply: filtered }]);
  assert.equal(next.conversation.scenario.courseCode, '61739');

  const withoutTarget = service.answer('מה דרישות הקדם?');
  assert.equal(withoutTarget.key, 'recommend.askCourse');
  const direct = service.answer('61739', [{ role: 'bot', reply: withoutTarget }]);
  assert.equal(direct.recommendations[0].code, '61739');
  assert.equal(direct.intent, 'prerequisites');
});

test('asks for missing or out-of-range constraints and rechecks interpreted requests against the catalog', () => {
  const { auth, service } = runtime();
  auth.login('student', 'Student123!');
  const semester = service.answer('אילו קורסים יש בסמסטר 30?');
  assert.equal(semester.key, 'recommend.askSemester');
  assert.equal(service.answer('השני', [{ role: 'bot', reply: semester }]).conversation.semester, 2);
  const missing = service.answer('אני רוצה עד כמה נקודות זכות');
  assert.equal(missing.key, 'recommend.askCredits');
  assert.equal(service.answer('٢٢', [{ role: 'bot', reply: missing }]).conversation.credits, 22);
  assert.equal(service.answerInterpreted({ intent: 'unknown', courseCodes: ['61739'] }), null);
  assert.equal(service.answerInterpreted({ intent: 'prerequisites', courseCodes: ['999999'] }).key, 'recommend.askCourse');
  const canonical = service.answerInterpreted({ intent: 'recommendations', semester: 2, credits: 20 });
  assert.equal(canonical.key, 'recommend.plan');
  assert.ok(canonical.recommendations.every(({ sourceUrl }) => sourceUrl === verifiedSource));
  assert.equal(service.answerInterpreted({ intent: 'overview', courseCodes: ['61739'], answer: 'Invented' }).recommendations[0].code, '61739');
});

test('keeps explicitly requested semesters ahead of retakes, and the active plan ahead of the student profile', () => {
  const { app, auth, service } = runtime();
  auth.login('student', 'Student123!');
  auth.updateCourseProgress('61741', 'failed');
  app.cache.update((state) => { state.scheduleCourses['61740'] = {}; });
  const scheduledCredits = app.api.curriculum('61740', 'softwareEngineering').credits;
  const threads = [
    ['אשמח להמלצה על קורסים לסמסטר 2', 'אני רוצה עד 20 נקודות זכות', 'ומה לגבי סמסטר 3?', 'תמליץ לי על קורסים'],
    ['أرغب في توصية بمساقات للفصل الدراسي الثاني', 'أريد حتى ٢٠ ساعة معتمدة', 'وماذا عن الفصل الثالث؟', 'اقترح علي مساقات'],
  ];
  for (const prompts of threads) {
    const history = [];
    for (const [index, text] of prompts.entries()) {
      const reply = service.answer(text, history);
      const semester = index < 2 ? 2 : 3;
      assert.equal(reply.params.semester, semester, text);
      assert.ok(reply.recommendations.length, text);
      assert.ok(reply.recommendations.every((course) => course.semester === semester), text);
      if (index > 0) {
        assert.equal(reply.conversation.credits, 20);
        assert.ok(reply.recommendations.every(({ credits }) => Number.isFinite(credits)));
        assert.ok(reply.recommendations.reduce((sum, course) => sum + course.credits, scheduledCredits) <= 20);
      }
      history.push({ role: 'user', text }, { role: 'bot', reply });
    }

    const afterFaq = [...history, { role: 'bot', reply: { key: 'resources.faq1.answer' } }];
    assert.equal(service.answer(prompts[3], afterFaq).params.semester, 3);
    assert.equal(service.answer('סמסטר 4', history).params.semester, 4);
    assert.equal(service.answer(prompts[3], history, { topicStart: history.length }).params.semester, 1);
  }
  assert.equal(service.answer('אני בסמסטר 1 ומבקש המלצות לקורסים לסמסטר 2').params.semester, 2);
  assert.equal(service.answer('המלצות לסמסטר 2 או לסמסטר 3').key, 'recommend.askSemester');
});

test('credit caps count every displayed course and reject unverified or already over-budget plans', () => {
  const { service } = runtime();
  const rows = [
    row('10001', { credits: 11 }),
    row('10002', { credits: 12, prerequisites: ['54321'] }),
    row('10003', { credits: 7, prerequisites: null }),
    row('10004', { credits: null }),
    row('10005', { credits: 1 }),
  ];
  const combined = service.evaluate(rows, { semester: 2, credits: 20, scheduledCredits: [2] });
  assert.equal(combined.map(({ code }) => code).join(','), '10001,10005');
  assert.ok(combined.reduce((sum, course) => sum + course.credits, 2) <= 20);
  assert.equal(service.evaluate(rows, { semester: 2, credits: 20, scheduledCredits: [null] }).length, 0);
  assert.equal(service.evaluate(rows, { semester: 2, credits: 20, scheduledCredits: [21] }).length, 0);
});

test('Gemini interpretation cannot replace an explicit or established term and budget', () => {
  const { app, auth, service } = runtime();
  auth.login('student', 'Student123!');
  const prior = service.answer('אשמח להמלצה על קורסים לסמסטר 2');
  const withBudget = service.answer('אני רוצה עד 20 נקודות זכות', [{ role: 'bot', reply: prior }]);
  const history = [{ role: 'bot', reply: prior }, { role: 'bot', reply: withBudget }];
  const mock = { intent: 'recommendations', semester: 1, credits: 60 };
  const explicit = service.answerInterpreted(mock, history, { text: 'ומה לגבי סמסטר 3?' });
  assert.equal(explicit.params.semester, 3);
  assert.equal(explicit.conversation.credits, 20);
  assert.ok(explicit.recommendations.every(({ semester }) => semester === 3));
  const implicit = service.answerInterpreted(mock, history, { text: 'תמליץ לי על קורסים' });
  assert.equal(implicit.params.semester, 2);
  assert.equal(implicit.conversation.credits, 20);
  for (const course of app.api.courses()) {
    if (app.api.curriculum(course.code, 'softwareEngineering')?.semester === 2) {
      auth.updateCourseProgress(course.code, 'passed');
    }
  }
  auth.updateCourseProgress('61741', 'failed');
  const noMatch = service.answerInterpreted(mock, history, { text: 'אשמח להמלצה על קורסים לסמסטר 2' });
  assert.equal(noMatch.key, 'recommend.noWithinWorkload');
  assert.equal(noMatch.conversation.semester, 2);
  assert.equal(noMatch.recommendations, undefined);
  assert.equal(service.answerInterpreted(mock, history, { text: 'קורסים לסמסטר 30' }).key, 'recommend.askSemester');
});

test('administrator uses a manually chosen curriculum without fabricated academic progress', () => {
  const { app, auth, service } = runtime();
  auth.login('admin', 'SWBotAdmin123!');
  const question = 'תמליץ לי על קורסים';
  assert.equal(service.answer(question).key, 'recommend.askDepartment');
  assert.equal(service.answer(question, [], { scope: { department: 'invalid', semester: 1 } }).key, 'recommend.askDepartment');
  const noTerm = { scope: { department: 'softwareEngineering', semester: null } };
  assert.equal(service.answer(question, [], noTerm).key, 'recommend.askSemester');
  assert.equal(service.answer('אילו קורסים בסמסטר הבא?', [], noTerm).key, 'recommend.askSemester');
  app.cache.update((state) => { state.scheduleCourses['61743'] = {}; });
  const manual = { scope: { department: 'softwareEngineering', semester: 1 } };
  const reply = service.answer('אשמח להמלצה על קורסים לסמסטר 2', [], manual);
  assert.equal(reply.params.semester, 2);
  assert.ok(reply.recommendations.every(({ semester, department, planned, unmet }) =>
    semester === 2 && department === 'softwareEngineering' && !planned && !unmet.length));
  assert.ok(reply.recommendations.some(({ code }) => code === '61743'));
  assert.equal(service.answer(question, [{ role: 'bot', reply }], noTerm).params.semester, 2);
  assert.equal(service.answer(question, [], manual).params.semester, 1);
  assert.equal(auth.currentUser().department, undefined);
});
