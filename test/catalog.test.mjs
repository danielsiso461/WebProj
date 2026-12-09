import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import { parseCurriculum, updateCatalog } from '../scripts/fetch-academic-courses.mjs';

const root = new URL('../', import.meta.url);
const load = async (files, initial = {}) => {
  const context = vm.createContext({ window: {}, ...initial });
  context.SWBOT = context.window.SWBOT = initial.SWBOT ?? {};
  for (const file of files) {
    vm.runInContext(await readFile(new URL(file, root), 'utf8'), context);
  }
  return context.SWBOT;
};

test('one course code can belong to separate degree curricula without sharing scoped requirements', async () => {
  const { api } = await load(['js/DataAccess/catalog-data.js', 'js/DataAccess/apiClient.js']);
  assert.deepEqual(
    Object.fromEntries(api.academicPrograms().map(({ department }) => [
      department, api.courses().filter((course) => api.curriculum(course.code, department)).length,
    ])),
    { softwareEngineering: 117, computerScience: 26, informationSystems: 45 },
  );
  assert.equal(new Set(api.courses().map(({ code }) => code)).size, api.courses().length);
  assert.equal(api.curriculum('65001', 'softwareEngineering'), null);
  assert.equal(api.curriculum('65001', 'computerScience', '2027-2028'), null);
  assert.equal(api.curriculum('65001', 'computerScience', '2026-2027').semester, 1);
  const shared = api.course('11004');
  assert.equal(shared.curricula.length, 3);
  assert.equal(api.curriculum('11004', 'computerScience').prerequisites, null);
  assert.ok(Array.isArray(api.curriculum('11004', 'softwareEngineering').prerequisites));
  for (const course of api.courses()) {
    for (const curriculum of course.curricula) {
      assert.equal(curriculum.verificationStatus, 'cached-official');
      assert.equal(curriculum.availability, 'unverified');
      assert.equal(new URL(curriculum.sourceUrl).hostname, 'w3.braude.ac.il');
    }
  }
});

test('catalog filters default to the student program and recognize alternate scripts and years', async () => {
  const { courses } = await load([
    'js/DataAccess/catalog-data.js', 'js/DataAccess/apiClient.js', 'js/Localization/course-names.js',
    'js/Localization/translation-service.js', 'js/Courses/course-search.js',
  ], { SWBOT: {
    cache: { get: () => ({ lang: 'ar' }) },
    user: { Auth: { currentUser: () => ({ department: 'computerScience' }), departments: ['computerScience', 'softwareEngineering', 'informationSystems'] } },
    ui: { cls: {}, esc: String },
    messages: new Proxy({}, { get: (_target, key) => [key, key, key] }),
  } });
  const inputs = new Map();
  const root = { querySelector(id) {
    if (!inputs.has(id)) inputs.set(id, {});
    return inputs.get(id);
  } };
  const search = courses.CourseSearch;
  search.render(root, () => {});
  assert.equal(search.filtered().length, 26);
  assert.equal(search.matches(search.filtered().find(({ code }) => code === '65001'), '٦٥٠٠١'), true);
  inputs.get('#cs-dept').value = 'informationSystems';
  inputs.get('#cs-dept').onchange();
  assert.equal(search.filtered().length, 45);
  inputs.get('#cs-year').value = '2027-2028';
  inputs.get('#cs-year').onchange();
  assert.equal(search.filtered().length, 0);
});

test('historical timetable observations cannot be selected as current study groups', async () => {
  const { api } = await load(['js/DataAccess/catalog-data.js', 'js/DataAccess/apiClient.js']);
  const historical = api.timetableObservation('61741', 'softwareEngineering', '2026-2027');
  assert.equal(historical.retrievedAt, '2026-11-05');
  assert.equal(historical.sections.length, 7);
  assert.equal(api.timetableObservation('61741', 'informationSystems', '2026-2027'), null);
  const groups = api.groups('61741', 'softwareEngineering');
  assert.ok(groups.length);
  assert.ok(groups.every((group) => group.verificationStatus === 'demonstration'));
  assert.equal(api.groups('65001', 'computerScience').length, 0);
});

const heading = '<tr><th>מספר הקורס</th><th>שם הקורס</th><th>הרצאה</th><th>נקודות זכות</th><th>קדם</th></tr>';
const section = (title, rows, type = '') =>
  `<a class="accordion-title">${title}</a>${type && `<strong>${type}</strong>`}<table>${heading}${rows}</table>`;
const row = (code, name, hours, credits, requirements = '') =>
  `<tr><td>${code}</td><td>${name}</td><td>${hours}</td><td>${credits}</td><td>${requirements}</td></tr>`;
const program = {
  department: 'softwareEngineering', academicYear: '2026-2027', semesters: 2,
  sourceUrl: 'https://w3.braude.ac.il/shnaton-26-27/bsc/software/', retrievedAt: '2026-12-01',
};

test('the importer validates all expected semester tables and retains missing and complex fields as unknown', () => {
  const first = section('סמסטר 1', row('12345', 'מבחן', '2', '3'), 'חובה');
  const second = section('סמסטר 2*', row('12346', 'מבחן ב', '–', '–', '12345 או פטור'));
  const elective = section('אשכול בחירה', row('12347', 'מבחן ג', '3', '2.5'));
  const candidates = parseCurriculum(first + second + elective, program);
  assert.equal(candidates.get('12345').semester, 1);
  assert.equal(candidates.get('12345').elective, false);
  assert.equal(candidates.get('12346').lecture, 0);
  assert.equal(candidates.get('12346').credits, null);
  assert.equal(candidates.get('12346').prerequisites, null);
  assert.equal(candidates.get('12346').requirementsText, '12345 או פטור');
  assert.equal(candidates.get('12347').semester, null);
  assert.equal(candidates.get('12347').elective, true);
  assert.throws(() => parseCurriculum(first, program), /semester tables/);
});

test('catalog replacement keeps other programs and refuses truncated or regressed data', () => {
  const oldScope = { ...program, name: 'מבחן', semester: 1, elective: false, credits: 3, lecture: 2,
    tutorial: null, lab: null, prerequisites: [], corequisites: [], requirementsText: 'אין' };
  const otherScope = { ...oldScope, department: 'informationSystems', credits: 4 };
  const catalog = [{ code: '12345', name: 'מבחן', lecturers: [], curricula: [oldScope, otherScope] }];
  assert.throws(() => updateCatalog(catalog, program, new Map()), /missing/);
  assert.throws(() => updateCatalog(catalog, program, new Map([['12345', { ...oldScope, credits: null }]])), /lost credits/);
  const revised = updateCatalog(catalog, program, new Map([
    ['12345', { ...oldScope, credits: 5, elective: null, requirementsText: '12346 או פטור' }],
  ]));
  assert.equal(revised[0].credits, 5);
  assert.equal(revised[0].elective, false);
  assert.equal(revised[0].curricula[0].prerequisites, null);
  assert.equal(revised[0].curricula[1], otherScope);
  assert.equal(catalog[0].curricula[0].credits, 3);
});
