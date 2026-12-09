window.SWBOT = window.SWBOT || {};

(function () {
  const locales = {
    he: { index: 0, locale: 'he-IL', dir: 'rtl' },
    ar: { index: 1, locale: 'ar', dir: 'rtl' },
    en: { index: 2, locale: 'en', dir: 'ltr' },
  };
  const reported = new Set();
  const hasLanguage = (language) => Object.hasOwn(locales, language);

  function lang() {
    const preferred = SWBOT.cache.get().lang;
    return hasLanguage(preferred) ? preferred : 'he';
  }

  function missing(language, key) {
    const label = `${language}:${key}`;
    if (!reported.has(label)) {
      reported.add(label);
      console.warn(`Missing SW-BOT translation: ${label}`);
    }
    return `[${label}]`;
  }

  function t(key, params = {}, language = lang()) {
    if (!hasLanguage(language)) language = lang();
    const entry = SWBOT.messages[key];
    const template = entry?.[locales[language].index];
    return typeof template === 'string'
      ? template.replace(/\{(\w+)\}/g, (tag, name) => Object.hasOwn(params, name) ? String(params[name]) : tag)
      : missing(language, key);
  }

  function courseName(course, language = lang()) {
    if (!course) return '';
    const translation = SWBOT.courseNames?.[course.code]?.[language];
    if (translation) return translation;
    if (language === 'ar' && course.name) missing(language, `course.${course.code}`);
    return course.name || String(course.code ?? '');
  }

  function date(value) {
    if (!value) return '';
    const instant = new Date(value);
    if (Number.isNaN(instant.valueOf())) return String(value);
    const options = { dateStyle: 'medium', calendar: 'gregory' };
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) options.timeZone = 'UTC';
    return new Intl.DateTimeFormat(locales[lang()].locale, options).format(instant);
  }

  function number(value, options) {
    return new Intl.NumberFormat(locales[lang()].locale, options).format(value);
  }

  function searchText(value) {
    const digitValue = (base) => (digit) => String(digit.charCodeAt(0) - base);
    return String(value ?? '').toLowerCase().normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .replace(/[ـ׳״'"]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/[٠-٩]/g, digitValue(0x0660))
      .replace(/[۰-۹]/g, digitValue(0x06f0))
      .replace(/\s+/g, ' ')
      .trim();
  }

  function apply() {
    const language = lang();
    document.documentElement.lang = language;
    document.documentElement.dir = locales[language].dir;
    document.title = t('app.title');
    document.querySelectorAll('[data-i18n]').forEach((node) => {
      node.textContent = t(node.dataset.i18n);
    });
    document.querySelectorAll('[data-i18n-aria-label]').forEach((node) => {
      node.setAttribute('aria-label', t(node.dataset.i18nAriaLabel));
    });
  }

  function setLang(language) {
    if (!hasLanguage(language) || language === lang()) return;
    SWBOT.cache.setLang(language);
    apply();
    SWBOT.bus.emit('language:changed', language);
  }

  SWBOT.i18n = { lang, t, courseName, date, number, searchText, apply, setLang };
})();
