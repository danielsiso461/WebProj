window.SWBOT = window.SWBOT || {};

(function () {
  const KEY = 'swbot-v2';
  const DEFAULTS = {
    user: null,
    picks: {},
    grades: {},
    announcements: [],
    chat: [],
    lang: 'he',
  };

  function load() {
    try {
      return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
    } catch {
      return { ...DEFAULTS };
    }
  }

  let state = load();

  SWBOT.cache = {
    get() {
      return state;
    },
    update(fn) {
      fn(state);
      try {
        localStorage.setItem(KEY, JSON.stringify(state));
      } catch {
        SWBOT.ui.toast('לא ניתן לשמור מקומית (אחסון מלא או חסום)');
      }
      SWBOT.bus.emit('data:changed', state);
    },
    reset() {
      state = { ...DEFAULTS };
      localStorage.removeItem(KEY);
      SWBOT.bus.emit('data:changed', state);
    },
  };
})();
