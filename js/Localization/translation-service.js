window.SWBOT = window.SWBOT || {};

(function () {
  const DICT = {
    he: { home: 'דף הבית', chat: 'צ׳אט', courses: 'קורסים', schedule: 'מערכת שעות', grades: 'ממוצע', announcements: 'הודעות', resources: 'מידע אקדמי', profile: 'פרופיל', admin: 'ניהול', login: 'כניסה', logout: 'יציאה' },
    en: { home: 'Home', chat: 'Chat', courses: 'Courses', schedule: 'Timetable', grades: 'Average', announcements: 'Announcements', resources: 'Resources', profile: 'Profile', admin: 'Admin', login: 'Sign in', logout: 'Sign out' },
  };
  const DIRS = { he: 'rtl', en: 'ltr' };

  SWBOT.i18n = {
    lang() {
      return SWBOT.cache.get().lang || 'he';
    },
    t(key) {
      return (DICT[SWBOT.i18n.lang()] || DICT.he)[key] || key;
    },
    apply() {
      const lang = SWBOT.i18n.lang();
      document.documentElement.lang = lang;
      document.documentElement.dir = DIRS[lang] || 'rtl';
    },
    setLang(lang) {
      SWBOT.cache.update((s) => {
        s.lang = lang;
      });
      SWBOT.i18n.apply();
    },
  };
})();
