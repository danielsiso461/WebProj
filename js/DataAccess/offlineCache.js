window.SWBOT = window.SWBOT || {};

(function () {
  const KEY = 'swbot-v2';
  const LANGUAGES = ['he', 'ar', 'en'];
  const TOPICS = new Map([
    ['course-recommendations', 'recommendations'],
    ['timetable', 'schedule'],
    ['resources.faq1.answer', 'registration'],
    ['resources.faq2.answer', 'credits'],
    ['resources.faq3.answer', 'courseTypes'],
    ['resources.faq4.answer', 'grades'],
    ['resources.faq5.answer', 'exams'],
    ['chat.answer.average', 'grades'],
    ['chat.answer.noGrades', 'grades'],
    ['chat.answer.courseAdded', 'schedule'],
    ['chat.answer.courseRemoved', 'schedule'],
  ]);
  const UNANSWERED = new Set(['chat.answer.help', 'chat.answer.error', 'chat.answer.courseNotFound']);
  const users = new Map();
  const startedConversations = new WeakSet();
  const chatRequests = new WeakMap();
  let activeUsername = null;
  let persisted = null;

  function personalDefaults() {
    return { scheduleCourses: {}, gradeCourses: {}, chat: [], topicFeedback: { through: 0, ratings: [] } };
  }

  function load() {
    try {
      persisted = localStorage.getItem(KEY);
      const data = JSON.parse(persisted || '{}');
      return {
        lang: LANGUAGES.includes(data?.lang) ? data.lang : 'he',
        announcements: Array.isArray(data?.announcements) ? data.announcements : [],
      };
    } catch {
      return { lang: 'he', announcements: [] };
    }
  }

  const state = {
    ...load(),
    ...personalDefaults(),
    get user() {
      return SWBOT.user?.Auth?.currentUser() || null;
    },
  };

  function saveShared(showError = true) {
    try {
      const shared = JSON.stringify({ lang: state.lang, announcements: state.announcements });
      if (shared !== persisted) {
        localStorage.setItem(KEY, shared);
        persisted = shared;
      }
    } catch {
      if (showError) SWBOT.ui.toastMessage('app.storageError');
    }
  }

  // The previous schema mixed unowned private data and editable roles with shared data.
  if (persisted !== null) saveShared(false);

  function rememberActive() {
    if (activeUsername === null) return;
    const { scheduleCourses, gradeCourses, chat, topicFeedback } = state;
    users.set(activeUsername, { scheduleCourses, gradeCourses, chat, topicFeedback });
  }

  SWBOT.bus.on('auth:changed', () => {
    rememberActive();
    activeUsername = SWBOT.user.Auth.currentUser()?.username ?? null;
    Object.assign(state, users.get(activeUsername) || personalDefaults());
    rememberActive();
  });

  function topicOf(message) {
    const key = message.topic || message.reply?.topic || message.reply?.key;
    if (message.reply?.intent === 'prerequisites') return 'prerequisites';
    return TOPICS.get(key) || (SWBOT.activity.TOPICS.includes(key) ? key : 'general');
  }

  function responseMode(message) {
    if (message.mode === 'ai') {
      if (message.ai?.provider === 'gemini') return 'ai';
      return message.reply?.mode === 'local' ? 'local' : 'rule';
    }
    return SWBOT.activity.MODES.includes(message.mode) ? message.mode : null;
  }

  function answerReaction(message) {
    return typeof message.feedback === 'object' ? message.feedback?.reaction : message.feedback;
  }

  function isAnswer(message) {
    return message?.role === 'bot' && !message.pending;
  }

  function activeFeedbackTopic() {
    const { chat, topicFeedback } = state;
    const end = chat.findLastIndex(isAnswer) + 1;
    return end > topicFeedback.through ? { start: topicFeedback.through, end, conversation: chat } : null;
  }

  SWBOT.cache = {
    get() {
      return state;
    },
    update(fn, changeEvent = 'data:changed') {
      fn(state);
      rememberActive();
      saveShared();
      SWBOT.bus.emit(changeEvent, state);
    },
    setLang(lang) {
      if (!LANGUAGES.includes(lang)) return;
      state.lang = lang;
      saveShared();
    },
    reset() {
      Object.assign(state, personalDefaults());
      rememberActive();
      SWBOT.bus.emit('data:changed', state);
    },
    recordChatQuestion(message) {
      if (!state.user || message?.role !== 'bot' || chatRequests.has(message)) return;
      const { chat, user } = state;
      const first = !startedConversations.has(chat);
      startedConversations.add(chat);
      chatRequests.set(message, SWBOT.activity.begin(user.department, first));
      if (!message.pending) SWBOT.cache.recordChatOutcome(message);
    },
    recordChatOutcome(message) {
      const request = chatRequests.get(message);
      if (!request || !isAnswer(message)) return;
      chatRequests.set(message, null);
      const mode = responseMode(message);
      SWBOT.activity.complete(request, {
        topic: topicOf(message),
        mode,
        unanswered: message.unanswered || (mode !== 'ai' && UNANSWERED.has(message.reply?.key)),
        aiUnavailable: message.aiUnavailable,
      });
    },
    activeFeedbackTopic,
    closeFeedbackTopic(topic, rating = null, comment = '') {
      const { chat, topicFeedback, user } = state;
      if (!user || !topic || topic.conversation !== chat || topic.start !== topicFeedback.through
        || topic.end <= topic.start || !isAnswer(chat[topic.end - 1])
        || (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5))
        || typeof comment !== 'string' || comment.length > 500) return false;

      let saved = true;
      SWBOT.cache.update(() => {
        topicFeedback.through = topic.end;
        if (rating === null) return;
        const answers = chat.slice(topic.start, topic.end).filter(isAnswer);
        const specificTopic = answers.findLast((answer) => topicOf(answer) !== 'general');
        const responseModes = [...new Set(answers.map(responseMode).filter(Boolean))];
        const record = {
          topicId: `${topic.start}-${topic.end}`,
          topic: specificTopic ? topicOf(specificTopic) : 'general',
          rating,
          comment: comment.trim(),
          department: user.department,
          createdAt: new Date().toISOString(),
          responseModes,
        };
        topicFeedback.ratings.push(record);
        saved = SWBOT.activity.submit({ ...record, kind: 'topic' }, user.studentId);
      });
      return saved;
    },
    answerReaction,
    answerFeedbackComment(message) {
      return message.feedbackComment ?? message.feedback?.comment ?? '';
    },
    recordAnswerFeedback(index, reaction, comment = '') {
      const message = state.chat[index];
      if (!state.user || !isAnswer(message) || answerReaction(message) || !['up', 'down'].includes(reaction)
        || typeof comment !== 'string' || comment.length > 500) return false;
      SWBOT.cache.update(() => {
        message.feedback = reaction;
        if (comment.trim()) message.feedbackComment = comment.trim();
        SWBOT.activity.submit({
          kind: 'answer', reaction, comment: SWBOT.cache.answerFeedbackComment(message),
          topic: topicOf(message), createdAt: new Date().toISOString(),
          department: state.user.department, responseModes: [responseMode(message)].filter(Boolean),
        }, state.user.studentId);
      });
      return true;
    },
    feedbackRecords(filters) {
      return state.user?.role === 'admin' ? SWBOT.activity.records(filters) : [];
    },
    usageStats(filters = {}) {
      const stats = {
        coursesSelected: 0, gradesEntered: 0, chatMessages: 0, conversations: 0, helpful: 0, unhelpful: 0, unanswered: 0,
        modes: { ai: 0, local: 0, rule: 0 }, aiFallbacks: 0, topics: {}, ratingsCount: 0, averageRating: null,
        ratingDistribution: [0, 0, 0, 0, 0], feedbackComments: [], questionsByDate: {}, conversationsByDate: {}, questionsByDepartment: {},
        conversationsByDepartment: {}, issues: {},
      };
      if (state.user?.role !== 'admin') return stats;
      let ratingsTotal = 0;
      for (const { scheduleCourses, gradeCourses } of users.values()) {
        stats.coursesSelected += Object.keys(scheduleCourses).length;
        stats.gradesEntered += Object.values(gradeCourses).filter(({ grade }) => Number.isFinite(grade)).length;
      }
      const issue = (topic) => stats.issues[topic] ??= { unanswered: 0, negative: 0, low: 0 };
      const add = (record, key, value) => { record[key] = (record[key] || 0) + value; };
      const sliced = Boolean(filters.topic || filters.mode);
      for (const day of SWBOT.activity.usage(filters)) {
        let questions = 0;
        let trackedUnanswered = 0;
        for (const [key, totals] of Object.entries(day.breakdown)) {
          const [topic, mode] = key.split('/');
          if ((filters.topic && topic !== filters.topic) || (filters.mode && mode !== filters.mode)) continue;
          if (totals.unanswered) issue(topic).unanswered += totals.unanswered;
          trackedUnanswered += totals.unanswered;
          if (!sliced) continue;
          questions += totals.questions;
          add(stats.topics, topic, totals.questions);
          if (mode in stats.modes) stats.modes[mode] += totals.questions;
          stats.unanswered += totals.unanswered;
          stats.aiFallbacks += totals.aiFallbacks;
        }
        if (!sliced) {
          questions = day.questions;
          stats.conversations += day.conversations;
          stats.unanswered += day.unanswered;
          stats.aiFallbacks += day.aiFallbacks;
          const unattributed = Math.max(0, day.unanswered - trackedUnanswered);
          if (unattributed) issue('unknown').unanswered += unattributed;
          add(stats.conversationsByDate, day.day, day.conversations);
          add(stats.conversationsByDepartment, day.department, day.conversations);
          for (const [topic, total] of Object.entries(day.topics)) if (total) add(stats.topics, topic, total);
          for (const [mode, total] of Object.entries(day.modes)) stats.modes[mode] += total;
        }
        stats.chatMessages += questions;
        if (questions || !sliced) {
          add(stats.questionsByDate, day.day, questions);
          add(stats.questionsByDepartment, day.department, questions);
        }
      }
      for (const record of SWBOT.cache.feedbackRecords(filters)) {
        const { kind, rating, reaction, comment } = record;
        if (reaction === 'up') stats.helpful += 1;
        if (reaction === 'down') {
          stats.unhelpful += 1;
          issue(record.topic).negative += 1;
        }
        if (kind === 'topic') {
          stats.ratingsCount += 1;
          ratingsTotal += rating;
          stats.ratingDistribution[rating - 1] += 1;
          if (rating <= 2) issue(record.topic).low += 1;
        }
        if (comment) stats.feedbackComments.push(record);
      }
      if (stats.ratingsCount) stats.averageRating = ratingsTotal / stats.ratingsCount;
      return stats;
    },
  };
})();
