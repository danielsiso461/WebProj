const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

function runtime(storage = new Map()) {
  const context = vm.createContext({
    clearTimeout,
    document: { documentElement: {}, getElementById: () => null, querySelectorAll: () => [] },
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
  });
  context.window = context;
  for (const file of [
    'core/events.js',
    'core/ui.js',
    'DataAccess/offlineCache.js',
    'DataAccess/anonymous-activity.js',
    'UserManagement/auth-service.js',
    'Localization/chat-messages.js',
    'Localization/content-messages.js',
    'Localization/feedback-messages.js',
    'Localization/admin-activity-messages.js',
    'Localization/translation-service.js',
    'Administration/analytics-charts.js',
    'Administration/usage-statistics.js',
    'Administration/reports-export.js',
  ]) {
    vm.runInContext(readFileSync(join(__dirname, '..', 'js', file), 'utf8'), context, { filename: file });
  }
  const { cache, admin, i18n, user } = context.SWBOT;
  const notices = [];
  context.SWBOT.ui.toastMessage = (key) => notices.push(key);
  const auth = user.Auth;
  assert.equal(auth.login('student', 'Student123!').profile.role, 'student');
  return { auth, cache, admin, i18n, storage, notices };
}

function exchange(cache, answer) {
  const message = { role: 'bot', ...answer };
  cache.update(({ chat }) => {
    chat.push({ role: 'user', text: 'Private transcript' }, message);
    cache.recordChatQuestion(message);
  });
  return message;
}

test('topic feedback is optional, validates the rating, and completes one segment of the continuing conversation', () => {
  const { cache } = runtime();
  assert.equal(cache.activeFeedbackTopic(), null);
  exchange(cache, { mode: 'local', topic: 'course-recommendations' });
  const firstTopic = cache.activeFeedbackTopic();
  for (const invalid of [0, 6, 2.5, '3', NaN]) assert.equal(cache.closeFeedbackTopic(firstTopic, invalid), false);
  assert.equal(cache.closeFeedbackTopic(firstTopic, 3, 'a'.repeat(501)), false);
  assert.equal(cache.closeFeedbackTopic(firstTopic, 5, 'Great references'), true);
  assert.equal(cache.closeFeedbackTopic(firstTopic, 1, 'Duplicate'), false);
  assert.equal(cache.activeFeedbackTopic(), null);
  assert.equal(cache.get().chat.length, 2);
  assert.equal(cache.get().topicFeedback.ratings[0].topic, 'recommendations');

  exchange(cache, { mode: 'rule', reply: { key: 'resources.faq4.answer' } });
  const nextTopic = cache.activeFeedbackTopic();
  assert.equal(nextTopic.start, firstTopic.end);
  assert.equal(cache.closeFeedbackTopic(nextTopic), true);
  assert.equal(cache.get().topicFeedback.ratings.length, 1);
  assert.equal(cache.get().chat.length, 4);
  assert.equal(cache.activeFeedbackTopic(), null);
});

test('an unfinished reply does not open a rating, and a new reply can begin the next topic', () => {
  const { cache } = runtime();
  exchange(cache, { pending: true });
  assert.equal(cache.activeFeedbackTopic(), null);
  cache.update(({ chat }) => {
    chat[1].pending = false;
    cache.recordChatOutcome(chat[1]);
  });
  const firstTopic = cache.activeFeedbackTopic();
  exchange(cache, { mode: 'ai' });
  assert.equal(cache.closeFeedbackTopic(firstTopic, 4), true);
  assert.equal(cache.activeFeedbackTopic().start, firstTopic.end);
  assert.equal(cache.activeFeedbackTopic().end, 4);
});

test('administrator statistics aggregate real modes, reactions, ratings and comments without converting old reactions', () => {
  const { cache, auth, admin, i18n, storage } = runtime();
  exchange(cache, {
    mode: 'local',
    topic: 'course-recommendations',
  });
  assert.equal(cache.recordAnswerFeedback(1, 'up', 'Existing helpful comment'), true);
  const topic = cache.activeFeedbackTopic();
  assert.equal(cache.closeFeedbackTopic(topic, 5, ' =1+1'), true);
  exchange(cache, { mode: 'ai', ai: { provider: 'gemini', answer: 'Private model output' } });
  assert.equal(cache.recordAnswerFeedback(3, 'down', 'Needs sources'), true);
  assert.equal(cache.recordAnswerFeedback(3, 'up', 'Duplicate'), false);
  assert.equal(cache.closeFeedbackTopic(cache.activeFeedbackTopic(), 2), true);
  exchange(cache, { mode: 'rule', reply: { key: 'chat.answer.help' }, aiUnavailable: true });
  exchange(cache, { mode: 'ai', reply: { mode: 'local' }, ai: { answer: 'Mocked model output' } });

  i18n.setLang('ar');
  assert.equal(cache.get().topicFeedback.ratings.length, 2);
  assert.equal(cache.feedbackRecords().length, 0);
  auth.logout();
  auth.login('admin', 'SWBotAdmin123!');
  assert.equal(cache.get().topicFeedback.ratings.length, 0);
  assert.equal(cache.closeFeedbackTopic(topic, 3), false);
  const stats = admin.UsageStatistics.stats();
  assert.equal(stats.helpful, 1);
  assert.equal(stats.unhelpful, 1);
  assert.equal(stats.unanswered, 1);
  assert.equal(stats.aiFallbacks, 1);
  assert.equal(stats.ratingsCount, 2);
  assert.equal(stats.chatMessages, 4);
  assert.equal(stats.conversations, 1);
  assert.equal(stats.averageRating, 3.5);
  assert.deepEqual(Array.from(stats.ratingDistribution), [0, 1, 0, 0, 1]);
  assert.deepEqual({ ...stats.modes }, { ai: 1, local: 2, rule: 1 });
  assert.equal(stats.topics.recommendations, 1);
  assert.deepEqual(Array.from(stats.feedbackComments, (record) => record.comment).sort(), ['=1+1', 'Existing helpful comment', 'Needs sources']);

  const report = admin.ReportsExport.toCsv(admin.UsageStatistics.reportRows());
  assert.match(report, /متوسط تقييم المواضيع","3\.5"/u);
  assert.doesNotMatch(report, /Needs sources/u);
  assert.doesNotMatch(storage.get('swbot-v2'), /Great references|Needs sources|topicFeedback/);
  const activity = storage.get('swbot-activity-v1');
  assert.doesNotMatch(activity, /Private transcript|Private model output|Mocked model output|Student123|SWBotAdmin123|username|studentId/);
});

test('anonymous reports survive reload, support combined filters, and redact identifiers from free-form comments', () => {
  const { cache, auth, storage } = runtime();
  auth.logout();
  auth.register({
    username: 'sample_user', name: 'Sample Person', studentId: '782345', department: 'informationSystems', year: 1, semester: 1,
    password: 'SampleTest123!', confirmPassword: 'SampleTest123!',
  });
  auth.login('sample_user', 'SampleTest123!');
  exchange(cache, { mode: 'local', topic: 'forms' });
  assert.equal(cache.recordAnswerFeedback(1, 'down', 'Email test@example.com and IDs 782345 ٧٨٢٣٤٥ ۷۸۲۳۴۵'), true);
  assert.equal(cache.closeFeedbackTopic(cache.activeFeedbackTopic(), 3, 'אحتاج מקור'), true);
  const reloaded = runtime(storage);
  assert.equal(reloaded.cache.get().chat.length, 0);
  assert.equal(reloaded.cache.feedbackRecords().length, 0);
  reloaded.auth.logout();
  reloaded.auth.login('admin', 'SWBotAdmin123!');
  const date = Object.keys(reloaded.cache.usageStats().questionsByDate)[0];
  const [feedback] = reloaded.cache.feedbackRecords({ start: date, end: date, department: 'informationSystems', kind: 'answer', reaction: 'down', topic: 'forms', mode: 'local' });
  assert.equal(feedback.comment, 'Email […] and IDs […] […] […]');
  assert.equal(reloaded.cache.feedbackRecords({ rating: 3 }).length, 1);
  assert.equal(reloaded.cache.feedbackRecords({ rating: 5 }).length, 0);
  assert.equal(reloaded.cache.usageStats({ start: '9999-01-01' }).chatMessages, 0);
  assert.equal(reloaded.cache.usageStats({ department: 'informationSystems' }).chatMessages, 1);
  assert.equal(reloaded.cache.usageStats({ department: 'computerScience' }).chatMessages, 0);
  assert.doesNotMatch(storage.get('swbot-activity-v1'), /782345|٧٨٢٣٤٥|۷۸۲۳۴۵|test@example\.com|Sample Person|sample_user|SampleTest123/);
  const contents = reloaded.admin.UsageStatistics.charts(reloaded.admin.UsageStatistics.stats({ start: '9999-01-01' }));
  assert.match(contents, /data-chart="questions"/);
  assert.match(contents, /No data for the selected period|אין נתונים לתקופה שנבחרה/u);
});


test('retains unsaved feedback when activity storage is damaged and resumes after recovery', () => {
  const key = 'swbot-activity-v1';
  const damaged = '{"days":';
  const storage = new Map([[key, damaged]]);
  const { auth, cache, notices } = runtime(storage);
  exchange(cache, { mode: 'local', topic: 'forms' });
  assert.equal(cache.closeFeedbackTopic(cache.activeFeedbackTopic(), 4, 'Keep my rating'), false);
  assert.equal(storage.get(key), damaged);
  assert.equal(notices.at(-1), 'app.storageError');
  assert.equal(cache.activeFeedbackTopic(), null);

  storage.set(key, '{}');
  exchange(cache, { mode: 'rule' });
  const saved = JSON.parse(storage.get(key));
  assert.deepEqual(saved.feedback.map(({ rating, comment }) => ({ rating, comment })), [
    { rating: 4, comment: 'Keep my rating' },
  ]);
  auth.logout();
  auth.login('admin', 'SWBotAdmin123!');
  assert.equal(cache.usageStats().chatMessages, 2);
  assert.equal(cache.usageStats().ratingsCount, 1);
});

test('analytics uses exact topic and source combinations while retaining older anonymous totals', () => {
  const today = new Date();
  const day = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())).toISOString().slice(0, 10);
  const storage = new Map([['swbot-activity-v1', JSON.stringify({
    days: { [day + '/softwareEngineering']: {
      questions: 4, conversations: 2, topics: { forms: 4 }, modes: { rule: 4 }, unanswered: 1,
    } },
  })]]);
  const { auth, cache, admin } = runtime(storage);
  exchange(cache, { mode: 'local', topic: 'recommendations' });
  exchange(cache, { mode: 'rule', topic: 'forms', unanswered: true });
  auth.logout();
  auth.login('admin', 'SWBotAdmin123!');

  const totals = cache.usageStats();
  assert.equal(totals.chatMessages, 6);
  assert.equal(totals.conversationsByDate[day], 3);
  assert.equal(totals.issues.unknown.unanswered, 1);
  assert.equal(totals.issues.forms.unanswered, 1);
  assert.equal(cache.usageStats({ topic: 'forms', mode: 'local' }).chatMessages, 0);

  const filters = { topic: 'forms', mode: 'rule' };
  const subset = cache.usageStats(filters);
  assert.equal(subset.chatMessages, 1);
  assert.equal(subset.modes.rule, 1);
  assert.equal(subset.issues.forms.unanswered, 1);
  assert.equal(subset.conversations, 0);
  const charts = admin.UsageStatistics.charts(subset, filters);
  assert.match(charts, /<polyline/);
  assert.match(charts, /data-chart="issues"/);
});
