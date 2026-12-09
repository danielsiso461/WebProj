window.SWBOT = window.SWBOT || {};

(function () {
  SWBOT.i18n.LanguageSelector = {
    render(el) {
      el.innerHTML = `
        <select data-i18n-aria-label="app.language" class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm">
          <option value="he" lang="he">עברית</option>
          <option value="ar" lang="ar">العربية</option>
          <option value="en" lang="en">English</option>
        </select>`;
      const select = el.querySelector('select');
      const sync = () => {
        select.value = SWBOT.i18n.lang();
        select.setAttribute('aria-label', SWBOT.i18n.t('app.language'));
      };
      sync();
      select.onchange = () => SWBOT.i18n.setLang(select.value);
      SWBOT.bus.on('language:changed', sync);
    },
  };
})();
