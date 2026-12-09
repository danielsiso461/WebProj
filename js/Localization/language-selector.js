window.SWBOT = window.SWBOT || {};

(function () {
  SWBOT.i18n.LanguageSelector = {
    render(el) {
      el.innerHTML = `
        <select aria-label="בחירת שפה" class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm">
          <option value="he">עברית</option>
          <option value="en">English</option>
        </select>`;
      const select = el.querySelector('select');
      select.value = SWBOT.i18n.lang();
      select.onchange = () => SWBOT.i18n.setLang(select.value);
    },
  };
})();
