const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

function runtime() {
  const storage = new Map();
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
    'UserManagement/auth-service.js',
    'Localization/chat-messages.js',
    'Localization/content-messages.js',
    'Localization/feedback-messages.js',
    'Localization/translation-service.js',
    'Administration/usage-statistics.js',
    'Administration/reports-export.js',
  ]) {
    vm.runInContext(readFileSync(join(__dirname, '..', 'js', file), 'utf8'), context, { filename: file });
  }
  const { cache, admin, i18n, user } = context.SWBOT;
  context.SWBOT.announcements = { AnnouncementList: { all: () => [] } };
  const auth = user.Auth;
  assert.equal(auth.login('student', 'Student123!').profile.role, 'student');
  return { auth, cache, admin, i18n, storage };
}

function exchange(cache, answer) {
  cache.update(({ chat }) => chat.push({ role: 'user', text: 'Question' }, { role: 'bot', ...answer }));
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
  cache.update(({ chat }) => { chat[1].pending = false; });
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
    feedback: 'up',
    feedbackComment: 'Existing helpful comment',
  });
  const topic = cache.activeFeedbackTopic();
  assert.equal(cache.closeFeedbackTopic(topic, 5, ' =1+1'), true);
  exchange(cache, { mode: 'ai' });
  assert.equal(cache.recordAnswerFeedback(3, 'down', 'Needs sources'), true);
  assert.equal(cache.recordAnswerFeedback(3, 'up', 'Duplicate'), false);
  assert.equal(cache.closeFeedbackTopic(cache.activeFeedbackTopic(), 2), true);
  exchange(cache, { mode: 'rule', reply: { key: 'chat.answer.help' }, aiUnavailable: true });

  i18n.setLang('ar');
  assert.equal(cache.get().topicFeedback.ratings.length, 2);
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
  assert.equal(stats.averageRating, 3.5);
  assert.deepEqual(Array.from(stats.ratingDistribution), [0, 1, 0, 0, 1]);
  assert.deepEqual({ ...stats.modes }, { ai: 1, local: 1, rule: 1 });
  assert.equal(stats.topics.recommendations, 1);
  assert.deepEqual(Array.from(stats.feedbackComments, (record) => record.comment), ['Existing helpful comment', 'Needs sources', '=1+1']);

  const report = admin.ReportsExport.toCsv(admin.UsageStatistics.reportRows());
  assert.match(report, /متوسط تقييم المواضيع","3\.5"/u);
  assert.match(report, /"'=1\+1"/u);
  assert.match(report, /Needs sources/u);
  assert.doesNotMatch(storage.get('swbot-v2'), /Great references|Needs sources|topicFeedback/);
});
