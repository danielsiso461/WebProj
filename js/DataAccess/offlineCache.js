window.SWBOT = window.SWBOT || {};

(function () {
  const KEY = 'swbot-v2';
  const LANGUAGES = ['he', 'ar', 'en'];
  const users = new Map();
  let activeUsername = null;
  let persisted = null;

  function personalDefaults() {
    return { picks: {}, grades: {}, chat: [] };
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
    const { picks, grades, chat } = state;
    users.set(activeUsername, { picks, grades, chat });
  }

  SWBOT.bus.on('auth:changed', () => {
    rememberActive();
    activeUsername = SWBOT.user.Auth.currentUser()?.username ?? null;
    Object.assign(state, users.get(activeUsername) || personalDefaults());
    rememberActive();
  });

  SWBOT.cache = {
    get() {
      return state;
    },
    update(fn) {
      fn(state);
      rememberActive();
      saveShared();
      SWBOT.bus.emit('data:changed', state);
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
    usageStats() {
      const stats = { coursesSelected: 0, gradesEntered: 0, chatMessages: 0, helpful: 0 };
      for (const { picks, grades, chat } of users.values()) {
        stats.coursesSelected += Object.keys(picks).length;
        stats.gradesEntered += Object.keys(grades).length;
        stats.chatMessages += chat.filter((message) => message.role === 'user').length;
        stats.helpful += chat.filter((message) => message.feedback === 'up').length;
      }
      return stats;
    },
  };
})();
