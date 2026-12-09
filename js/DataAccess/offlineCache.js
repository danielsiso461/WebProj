window.SWBOT = window.SWBOT || {};

(function () {
  const KEY = 'swbot-v2';
  const LANGUAGES = ['he', 'ar', 'en'];
  const TOPICS = new Map([
    ['course-recommendations', 'recommendations'],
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
  const MODES = ['ai', 'local', 'rule'];
  const UNANSWERED = new Set(['chat.answer.help', 'chat.answer.error', 'chat.answer.courseNotFound']);
  const users = new Map();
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
    return TOPICS.get(message.topic || message.reply?.topic || message.reply?.key) || 'general';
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
    activeFeedbackTopic,
    closeFeedbackTopic(topic, rating = null, comment = '') {
      const { chat, topicFeedback, user } = state;
      if (!user || !topic || topic.conversation !== chat || topic.start !== topicFeedback.through
        || topic.end <= topic.start || !isAnswer(chat[topic.end - 1])
        || (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5))
        || typeof comment !== 'string' || comment.length > 500) return false;

      SWBOT.cache.update(() => {
        topicFeedback.through = topic.end;
        if (rating === null) return;
        const answers = chat.slice(topic.start, topic.end).filter(isAnswer);
        const specificTopic = answers.findLast((answer) => topicOf(answer) !== 'general');
        const responseModes = [...new Set(answers.map((answer) => answer.mode).filter((mode) => MODES.includes(mode)))];
        topicFeedback.ratings.push({
          topicId: `${topic.start}-${topic.end}`,
          topic: specificTopic ? topicOf(specificTopic) : 'general',
          rating,
          comment: comment.trim(),
          department: user.department,
          createdAt: new Date().toISOString(),
          responseModes,
        });
      });
      return true;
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
      });
      return true;
    },
    usageStats() {
      const stats = {
        coursesSelected: 0, gradesEntered: 0, chatMessages: 0, helpful: 0, unhelpful: 0, unanswered: 0,
        modes: { ai: 0, local: 0, rule: 0 }, aiFallbacks: 0, topics: {}, ratingsCount: 0, averageRating: null,
        ratingDistribution: [0, 0, 0, 0, 0], feedbackComments: [],
      };
      let ratingsTotal = 0;
      for (const { scheduleCourses, gradeCourses, chat, topicFeedback } of users.values()) {
        stats.coursesSelected += Object.keys(scheduleCourses).length;
        stats.gradesEntered += Object.values(gradeCourses).filter(({ grade }) => Number.isFinite(grade)).length;
        for (const message of chat) {
          if (message.role === 'user') stats.chatMessages += 1;
          if (!isAnswer(message)) continue;
          const reaction = answerReaction(message);
          if (reaction === 'up') stats.helpful += 1;
          if (reaction === 'down') stats.unhelpful += 1;
          if (message.unanswered || (message.mode !== 'ai' && UNANSWERED.has(message.reply?.key))) stats.unanswered += 1;
          if (MODES.includes(message.mode)) stats.modes[message.mode] += 1;
          if (message.aiUnavailable) stats.aiFallbacks += 1;
          const topic = topicOf(message);
          stats.topics[topic] = (stats.topics[topic] || 0) + 1;
          const comment = SWBOT.cache.answerFeedbackComment(message);
          if (comment) stats.feedbackComments.push({ kind: 'answer', topic, reaction, comment });
        }
        for (const { topic, rating, comment } of topicFeedback.ratings) {
          stats.ratingsCount += 1;
          ratingsTotal += rating;
          stats.ratingDistribution[rating - 1] += 1;
          if (comment) stats.feedbackComments.push({ kind: 'topic', topic, rating, comment });
        }
      }
      if (stats.ratingsCount) stats.averageRating = ratingsTotal / stats.ratingsCount;
      return stats;
    },
  };
})();
