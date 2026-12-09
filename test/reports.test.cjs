const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

function runtime() {
  let timestamp = new Date(2026, 11, 9, 12).getTime();
  class TestDate extends Date {
    constructor(...args) { super(...(args.length ? args : [timestamp])); }
    static now() { return timestamp; }
  }

  const storage = new Map();
  const context = vm.createContext({
    Date: TestDate,
    URL,
    crypto: webcrypto,
    clearTimeout,
    addEventListener() {},
    document: { documentElement: {}, getElementById: () => null, querySelectorAll: () => [] },
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
  });
  context.window = context;
  const files = [
    'core/events.js',
    'core/ui.js',
    'DataAccess/catalog-data.js',
    'DataAccess/offlineCache.js',
    'DataAccess/anonymous-activity.js',
    'DataAccess/apiClient.js',
    'DataAccess/announcement-store.js',
    'DataAccess/resource-store.js',
    'Localization/auth-messages.js',
    'Localization/academic-messages.js',
    'Localization/chat-messages.js',
    'Localization/content-messages.js',
    'Localization/feedback-messages.js',
    'Localization/admin-activity-messages.js',
    'Localization/announcement-messages.js',
    'Localization/resource-management-messages.js',
    'Localization/report-messages.js',
    'Localization/translation-service.js',
    'UserManagement/auth-service.js',
    'Announcements/announcement-item.js',
    'Announcements/announcement-list.js',
    'Administration/analytics-charts.js',
    'Administration/usage-statistics.js',
    'Administration/reports-export.js',
  ];
  for (const file of files) {
    vm.runInContext(readFileSync(join(__dirname, '..', 'js', file), 'utf8'), context, { filename: file });
  }
  const { admin, activity, api, user, i18n } = context.SWBOT;
  return {
    reports: admin.ReportsExport,
    activity,
    api,
    auth: user.Auth,
    i18n,
    nextDay() { timestamp += 24 * 60 * 60 * 1000; },
  };
}

test('CSV encodes Hebrew and Arabic and neutralizes spreadsheet formulas', () => {
  const { reports } = runtime();
  const result = reports.toCsv([[
    'עברית', 'العربية', '=1+1', '  +1', '\u200F-1', '＝1', '\tvalue', 'a,"b"\nsecond line', -2, null,
  ], ['line', 0]]);

  assert.equal(result,
    '\uFEFF"עברית","العربية","\'=1+1","\'  +1","\'\u200F-1","\'＝1","\'\tvalue","a,""b""\nsecond line","-2",""\r\n"line","0"');
});

test('CSV exports honor admin access, scope dates and department, and keep raw student data out of summaries', () => {
  const { reports, activity, auth, i18n, nextDay } = runtime();
  assert.equal(reports.rows('catalog').length, 0);
  assert.equal(auth.login('student', 'Student123!').profile.role, 'student');
  assert.equal(reports.rows('usage').length, 0);

  const first = activity.begin('softwareEngineering', true);
  activity.complete(first, { topic: 'recommendations', mode: 'local' });
  const atNoon = (day) => day + 'T12:00:00Z';
  activity.submit({
    kind: 'answer', topic: 'recommendations', department: 'softwareEngineering', createdAt: atNoon(first.day),
    reaction: 'up', comment: '=feedback طالب@example.com 47891234', responseModes: ['local'],
  }, '47891234');
  activity.submit({
    kind: 'topic', topic: 'recommendations', department: 'softwareEngineering', createdAt: atNoon(first.day),
    rating: 5, comment: 'مفيد מאוד', responseModes: ['local'],
  });
  nextDay();
  const second = activity.begin('computerScience', true);
  activity.complete(second, { topic: 'exams', mode: 'rule' });
  activity.submit({
    kind: 'topic', topic: 'exams', department: 'computerScience', createdAt: atNoon(second.day), rating: 2,
  });
  auth.logout();
  assert.equal(auth.login('admin', 'SWBotAdmin123!').profile.role, 'admin');
  i18n.setLang('ar');

  const filter = { start: first.day, end: first.day, department: 'softwareEngineering' };
  const feedback = reports.rows('feedback', filter);
  assert.equal(feedback.length, 3);
  const csv = reports.toCsv(feedback);
  assert.match(csv, /مفيد מאוד/u);
  assert.match(csv, /"'=feedback/u);
  assert.doesNotMatch(csv, /example\.com|47891234|Student123|SWBotAdmin123|GEMINI_API_KEY/u);

  const ratings = reports.rows('ratings', filter);
  assert.equal(ratings.length, 2);
  assert.equal(ratings[1][5], 5);
  assert.equal(reports.rows('feedback', { department: 'informationSystems' }).length, 1);

  const topics = reports.rows('topics', filter);
  assert.equal(topics.length, 2);
  assert.equal(topics[1][1], 1);
  assert.match(topics[1][0], /[\p{Script=Arabic}]/u);
  const usage = new Map(reports.rows('usage', filter).slice(1));
  assert.equal(usage.get(i18n.t('admin.activity.questions')), 1);
  assert.equal(usage.get(i18n.t('admin.averageRating')), 5);
  assert.equal(usage.has(i18n.t('admin.announcementsCount')), false);
  assert.doesNotMatch(reports.toCsv(reports.rows('usage', filter)), /مفيد מאוד|feedback طالب/u);
});

test('catalog and managed content reports use saved records and official provenance', () => {
  const { reports, api, auth, i18n } = runtime();
  assert.equal(auth.login('admin', 'SWBotAdmin123!').profile.role, 'admin');
  i18n.setLang('en');

  const catalog = reports.rows('catalog', { department: 'informationSystems' });
  assert.equal(catalog.length, 2);
  const summary = api.catalogCoverage().find(({ department }) => department === 'informationSystems');
  assert.ok(summary.count > 0);
  assert.equal(summary.count, summary.cached + summary.verified + summary.unverified);
  assert.equal(catalog[1][2], summary.count);
  assert.equal(catalog[1][4], summary.cached);
  assert.match(catalog[1][9], /^https:\/\/w3\.braude\.ac\.il\//u);

  const announcement = api.saveAnnouncement({
    translations: { he: { title: '=הודעה', body: 'פרטי הודעה' }, ar: { title: 'إعلان', body: 'تفاصيل الإعلان' } },
    publicationDate: '2026-12-09', expirationDate: '', priority: 'high',
    category: 'academic', department: 'informationSystems', status: 'published',
  });
  assert.ok(announcement.id);
  i18n.setLang('he');
  const records = reports.rows('announcements', { start: '2026-12-09', department: 'informationSystems' });
  assert.equal(records.length, 2);
  assert.equal(records[1][0], announcement.id);
  assert.match(reports.toCsv(records), /"'=הודעה"/u);
  assert.equal(reports.rows('announcements', { end: '2026-12-08', department: 'informationSystems' }).length, 1);
  const general = reports.rows('announcements', { department: 'all' });
  assert.ok(general.length > 1);
  assert.ok(!general.slice(1).some(([id]) => id === announcement.id));
  assert.ok(general.slice(1).every((record) => record[4] === i18n.t('report.allAudience')));

  const faq = api.saveFAQ({
    question: { he: 'שאלה חדשה', ar: 'سؤال جديد' },
    answer: { he: 'תשובה חדשה', ar: 'إجابة جديدة' },
    department: 'informationSystems', category: 'courses', published: true,
  });
  assert.ok(faq.id || faq.item?.id);
  const faqRecords = reports.rows('faq', { department: 'informationSystems' });
  assert.equal(faqRecords.length, 2);
  assert.match(reports.toCsv(faqRecords), /שאלה חדשה/u);
  assert.match(reports.toCsv(faqRecords), /إجابة جديدة/u);
});
