const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

function runtime() {
  const summaryView = { innerHTML: '' };
  const context = vm.createContext({
    console,
    clearTimeout,
    document: { getElementById: (id) => id === 'ac-summary' ? summaryView : null },
    localStorage: { getItem: () => null, setItem() {} },
  });
  context.window = context;
  const load = (file) => vm.runInContext(readFileSync(join(__dirname, '..', 'js', file), 'utf8'), context, { filename: file });
  for (const file of [
    'core/events.js', 'core/ui.js', 'DataAccess/offlineCache.js', 'UserManagement/auth-service.js',
    'Localization/academic-messages.js', 'Localization/translation-service.js',
    'Schedule/schedule-builder.js', 'Grades/average-calculator.js',
  ]) load(file);

  const courses = {
    '10001': { code: '10001', credits: 3 },
    '10002': { code: '10002', credits: 5 },
    '10003': { code: '10003', credits: null },
  };
  const demo = { id: '1', verificationStatus: 'demonstration', meetings: [
    { typeId: 'lecture', day: 0, start: 8, end: 10 },
    { typeId: 'tutorial', day: 0, start: 11, end: 12 },
  ] };
  const { SWBOT } = context;
  SWBOT.api = {
    course: (code) => courses[code] || null,
    curriculum: (code, department, year) =>
      code === '10001' && department === 'informationSystems' && year === '2026-2027' ? { credits: 2 } : null,
    groups: (code, department, year) => {
      if (code === '10001' && department === 'informationSystems' && year === '2026-2027') return [demo];
      if (code !== '10003') return [];
      return [
        { id: 'lecture-1', meetings: [{ typeId: 'lecture', day: 1, start: 8, end: 10 }] },
        { id: 'lecture-2', meetings: [{ typeId: 'lecture', day: 2, start: 8, end: 10 }] },
        { id: 'lab-1', meetings: [{ typeId: 'lab', day: 3, start: 8, end: 10 }] },
      ];
    },
  };
  SWBOT.user.Auth.login('student', 'Student123!');
  return { state: SWBOT.cache.get(), grades: SWBOT.grades.rules, schedule: SWBOT.schedule.rules, bus: SWBOT.bus, summaryView };
}

test('grade and timetable selections can be duplicated across purposes and cleared independently', () => {
  const { state, grades, schedule } = runtime();
  schedule.setPick('10001', true);
  assert.equal(state.gradeCourses['10001'], undefined);
  assert.equal(schedule.meetings(state.scheduleCourses).length, 0);
  grades.setPick('10001', true);
  assert.equal(grades.setGrade('10001', 0), true);
  assert.equal(grades.summary().average, 0);
  grades.setPick('10001', true);
  assert.equal(state.gradeCourses['10001'].grade, 0);
  schedule.setPick('10001', false);
  assert.equal(state.gradeCourses['10001'].grade, 0);
  schedule.setPick('10001', true);
  grades.clear();
  assert.equal(state.gradeCourses['10001'], undefined);
  assert.ok(state.scheduleCourses['10001']);
  grades.setPick('10001', true);
  schedule.clear();
  assert.equal(state.scheduleCourses['10001'], undefined);
  assert.ok(state.gradeCourses['10001']);
});

test('the weighted average counts numeric zero and excludes invalid or empty values and unknown credits', () => {
  const { grades } = runtime();
  for (const code of ['10001', '10002', '10003']) grades.setPick(code, true);
  assert.equal(grades.setGrade('10001', 90), true);
  assert.equal(grades.setGrade('10002', 80), true);
  assert.equal(grades.setGrade('10003', 100), true);
  assert.equal(grades.setGrade('10002', 101), false);
  assert.equal(grades.setGrade('10002', -1), false);
  assert.equal(grades.setGrade('10002', NaN), false);
  assert.equal(grades.setGrade('10002', '80'), false);
  assert.equal(grades.summary().average, 83.75);
  assert.equal(grades.summary().credits, 8);
  assert.equal(grades.summary().count, 2);
  grades.setGrade('10002', null);
  assert.equal(grades.summary().average, 90);
  grades.setGrade('10001', 0);
  assert.equal(grades.summary().average, 0);
  grades.setGrade('10001', null);
  assert.equal(grades.summary().average, null);
  assert.equal(grades.summary().credits, 0);
  assert.equal(grades.weightedAverage([
    { code: '10001', credits: 3, grade: 100 },
    { code: '10001', credits: 3, grade: 100 },
    { code: '10002', credits: 5, grade: 20 },
  ]), 50);
});

test('saving a grade on blur refreshes the result without replacing the course inputs', () => {
  const { bus, grades, summaryView, state } = runtime();
  grades.setPick('10001', true);
  let pageRefreshes = 0;
  bus.on('data:changed', () => { pageRefreshes++; });
  grades.setGrade('10001', 87.5);
  assert.equal(pageRefreshes, 0);
  assert.equal(state.gradeCourses['10001'].grade, 87.5);
  assert.match(summaryView.innerHTML, /87\.5/);
});

test('explicit group selection preserves every meeting, and manual meetings detect actual overlap', () => {
  const { state, grades, schedule } = runtime();
  const scope = { department: 'informationSystems', academicYear: '2026-2027' };
  grades.setPick('10001', true, scope);
  grades.setGrade('10001', 85);
  assert.equal(grades.summary().credits, 2);
  schedule.setPick('10001', true, scope);
  schedule.setPick('10002', true);
  assert.equal(schedule.meetings(state.scheduleCourses).length, 0);
  assert.equal(schedule.setGroup('10001', 'bundle', '2'), false);
  assert.equal(schedule.setGroup('10001', 'bundle', '1'), true);
  assert.equal(schedule.meetings(state.scheduleCourses).length, 2);
  assert.equal(schedule.addManual('10002', { day: 0, typeId: 'lab', start: '10:00', end: '09:00' }), false);
  const manual = { day: 0, typeId: 'lab', start: '10:00', end: '11:00' };
  assert.equal(schedule.addManual('10002', manual), true);
  assert.equal(schedule.addManual('10002', manual), true);
  const scheduleMeetings = schedule.meetings(state.scheduleCourses);
  assert.equal(scheduleMeetings.length, 3);
  assert.equal(scheduleMeetings[0].verificationStatus, 'demonstration');
  assert.equal(scheduleMeetings[2].verificationStatus, 'manual');
  assert.equal(schedule.conflicts(scheduleMeetings).length, 0);
  schedule.addManual('10002', { ...manual, start: '09:30', end: '10:00' });
  assert.equal(schedule.conflicts(schedule.meetings(state.scheduleCourses)).length, 1);
  schedule.setGroup('10001', 'bundle', '');
  assert.equal(schedule.meetings(state.scheduleCourses).length, 2);
  assert.equal(grades.summary().average, 85);
});

test('changing a lecture group keeps separate lab selections', () => {
  const { state, schedule } = runtime();
  schedule.setPick('10003', true);
  schedule.setGroup('10003', 'lecture', 'lecture-1');
  schedule.setGroup('10003', 'lab', 'lab-1');
  schedule.setGroup('10003', 'lecture', 'lecture-2');
  assert.deepEqual(Array.from(schedule.meetings(state.scheduleCourses), ({ groupId }) => groupId), ['lecture-2', 'lab-1']);
});
