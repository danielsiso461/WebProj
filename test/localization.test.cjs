const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const js = join(__dirname, '..', 'js');

function app() {
  const storage = new Map();
  const context = vm.createContext({
    console: { warn: (message) => warnings.push(message) },
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
    document: {
      documentElement: {},
      querySelectorAll: () => [],
    },
  });
  const warnings = [];
  const events = [];
  const cache = {
    lang: 'he',
    scheduleCourses: { 61741: { groupIds: ['1'], manualMeetings: [] } },
    gradeCourses: { 61741: { grade: 94 } },
    announcements: [],
  };
  context.window = context;
  context.SWBOT = {
    cache: { get: () => cache, setLang: (language) => { cache.lang = language; } },
    bus: { on() {}, emit: (...args) => events.push(args) },
    user: { Auth: { currentUser: () => ({ role: 'admin' }) } },
  };
  const dictionaries = readdirSync(join(js, 'Localization')).filter((file) => file.endsWith('-messages.js'));
  for (const file of [
    'core/ui.js',
    'DataAccess/catalog-data.js',
    'DataAccess/apiClient.js',
    'DataAccess/announcement-store.js',
    'Localization/app-messages.js',
    ...dictionaries.filter((file) => file !== 'app-messages.js').map((file) => `Localization/${file}`),
    'Localization/course-names.js',
    'Localization/translation-service.js',
    'Courses/course-search.js',
    'Schedule/schedule-builder.js',
    'Grades/average-calculator.js',
    'Announcements/announcement-item.js',
    'Announcements/announcement-list.js',
  ]) {
    vm.runInContext(readFileSync(join(js, file), 'utf8'), context, { filename: file });
  }
  return { ...context.SWBOT, document: context.document, warnings, events, cache };
}

test('language changes update direction and title and leave application state in place', () => {
  const { i18n, document, events, cache } = app();
  i18n.apply();
  assert.equal(i18n.lang(), 'he');
  assert.equal(document.documentElement.dir, 'rtl');
  i18n.setLang('ar');
  assert.equal(document.documentElement.lang, 'ar');
  assert.equal(document.documentElement.dir, 'rtl');
  assert.match(document.title, /المساعد الأكاديمي/);
  assert.equal(cache.scheduleCourses[61741].groupIds[0], '1');
  assert.equal(cache.gradeCourses[61741].grade, 94);
  assert.deepEqual(events, [['language:changed', 'ar']]);
  i18n.setLang('en');
  assert.equal(document.documentElement.dir, 'ltr');
  i18n.setLang('unsupported');
  assert.equal(i18n.lang(), 'en');
});

test('every dictionary entry has all three languages and the same parameters', () => {
  const { messages } = app();
  const names = (text) => Array.from(text.matchAll(/\{(\w+)\}/g), (match) => match[1]).sort();
  for (const [key, [he, ar, en]] of Object.entries(messages)) {
    assert.ok(he?.trim() && ar?.trim() && en?.trim(), key);
    assert.deepEqual(names(ar), names(he), key);
    assert.deepEqual(names(en), names(he), key);
  }
});

test('missing text is visible and warned about once per language', () => {
  const { i18n, warnings } = app();
  i18n.setLang('ar');
  assert.equal(i18n.t('missing.example'), '[ar:missing.example]');
  assert.equal(i18n.t('missing.example'), '[ar:missing.example]');
  assert.deepEqual(warnings, ['Missing SW-BOT translation: ar:missing.example']);
});

test('every catalog course has an Arabic name and preserves its Hebrew source name', () => {
  const { api, i18n, warnings } = app();
  assert.ok(api.courses().length);
  for (const course of api.courses()) {
    assert.equal(i18n.courseName(course, 'he'), course.name, course.code);
    assert.match(i18n.courseName(course, 'ar'), /\p{Script=Arabic}/u, course.code);
  }
  assert.deepEqual(warnings, []);
  assert.equal(i18n.courseName(api.course('61741'), 'ar'), 'مقدمة في علوم الحاسوب');
});

test('simulated meetings retain stable academic data and expose translation identifiers', () => {
  const { api } = app();
  const groups = api.groups('61741');
  assert.ok(groups.length && groups[0].meetings.length);
  for (const group of groups) {
    for (const meeting of group.meetings) {
      assert.ok(['lecture', 'tutorial', 'lab'].includes(meeting.typeId));
      assert.ok(meeting.day >= 0 && meeting.day < 5);
      assert.ok(meeting.end > meeting.start);
    }
  }
  assert.equal(JSON.stringify(groups), JSON.stringify(api.groups('61741')));
});

test('every FAQ entry, form, and sample announcement has Arabic content', () => {
  const { api, i18n, announcements, warnings } = app();
  const arabic = /\p{Script=Arabic}/u;
  i18n.setLang('ar');
  for (const item of api.faq()) {
    assert.match(i18n.t(`resources.${item.id}.question`), arabic);
    assert.match(i18n.t(`resources.${item.id}.answer`), arabic);
  }
  for (const form of api.forms()) {
    assert.match(i18n.t(`resources.${form.id}.title`), arabic);
    assert.match(i18n.t(`resources.${form.id}.description`), arabic);
  }
  for (const entry of api.managedAnnouncements()) {
    const { title, body, category } = announcements.AnnouncementItem.display(entry);
    for (const value of [title, body, category]) assert.match(value, arabic);
  }
  assert.deepEqual(warnings, []);
});

test('an edited announcement replaces a sample and keeps its authored content across locales', () => {
  const { api, i18n, announcements, cache } = app();
  const sample = api.announcements()[0];
  cache.announcements.push({ ...sample, category: 'general', title: 'עדכון אישי', body: 'Original <text>' });
  const list = api.managedAnnouncements();
  assert.equal(list.length, api.announcements().length);
  const edited = list.find((entry) => entry.id === sample.id);
  for (const language of ['he', 'ar', 'en']) {
    i18n.setLang(language);
    const display = announcements.AnnouncementItem.display(edited);
    assert.equal(display.title, 'עדכון אישי');
    assert.equal(display.body, 'Original <text>');
    assert.equal(display.source, i18n.t('announcement.original'));
    assert.match(announcements.AnnouncementItem.render(edited), /Original &lt;text&gt;/);
  }
});

test('search recognizes Hebrew and Arabic names, lecturer names, and Arabic-Indic course codes in every language', () => {
  const { api, courses, i18n } = app();
  const course = { ...api.course('61741'), lecturers: ['ד״ר אברהם'] };
  for (const language of ['he', 'ar', 'en']) {
    i18n.setLang(language);
    for (const query of ['מבוא למדעי המחשב', 'مُقَدِّمة في عُلوم الحاسوب', '61741', '٦١٧٤١', 'דר אברהם']) {
      assert.equal(courses.CourseSearch.matches(course, query), true, query);
    }
    assert.equal(courses.CourseSearch.matches(course, 'أنظمة التشغيل'), false);
  }
});

test('language switching localizes schedule labels without changing meeting times or conflicts', () => {
  const { i18n, schedule, cache } = app();
  const { meetings, conflicts } = schedule.rules;
  const before = meetings(cache.scheduleCourses);
  assert.ok(before.length > 1);
  const conflict = { ...before[0], code: '61740' };
  assert.equal(conflicts([before[0], conflict]).length, 1);
  assert.equal(conflicts([before[0], { ...conflict, start: before[0].end }]).length, 0);
  assert.match(schedule.display.meeting(before[0], true), /[א-ת]/u);
  i18n.setLang('ar');
  assert.match(schedule.display.meeting(before[0], true), /\p{Script=Arabic}/u);
  assert.deepEqual(meetings(cache.scheduleCourses), before);
});

test('weighted average excludes ungraded and non-credit courses', () => {
  const { grades } = app();
  const { weightedAverage } = grades.rules;
  assert.equal(weightedAverage([{ credits: 4, grade: 80 }, { credits: 3, grade: 90 }]), 84.3);
  assert.equal(weightedAverage([{ credits: 4, grade: 80 }, { credits: 0, grade: 100 }, { credits: 3 }]), 80);
  assert.equal(weightedAverage([{ credits: 0, grade: 100 }, { credits: 3 }]), null);
});
