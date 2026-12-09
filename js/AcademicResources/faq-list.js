window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.resources = SWBOT.resources || {};

  function localized(item, language) {
    const { t } = SWBOT.i18n;
    return item.id
      ? { q: t(`resources.${item.id}.question`, {}, language), a: t(`resources.${item.id}.answer`, {}, language) }
      : item;
  }

  SWBOT.resources.FAQList = {
    render(root) {
      const { t, searchText } = SWBOT.i18n;
      const items = SWBOT.api.faq();
      const searchLabel = esc(t('resources.search'));
      root.innerHTML = `
        <h2 class="${cls.h2}">${esc(t('resources.faq'))}</h2>
        <input id="faq-search" name="faq-search" type="search" placeholder="${searchLabel}" aria-label="${searchLabel}" class="${cls.input} mb-3" />
        <div id="faq-items" class="space-y-2"></div>`;
      const paint = (query) => {
        const terms = searchText(query).split(' ').filter(Boolean);
        const list = items
          .filter((item) => !terms.length || ['he', 'ar', 'en'].some((language) => {
            const { q, a } = localized(item, language);
            const content = searchText(q + ' ' + a);
            return terms.every((term) => content.includes(term));
          }))
          .map((item) => localized(item));
        root.querySelector('#faq-items').innerHTML = list.length
          ? list.map((item) => SWBOT.resources.FAQItem.render(item)).join('')
          : `<p class="${cls.muted}">${esc(t('resources.empty'))}</p>`;
      };
      paint('');
      root.querySelector('#faq-search').oninput = (event) => paint(event.target.value);
    },
  };
})();
