window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.resources = SWBOT.resources || {};

  SWBOT.resources.FAQList = {
    render(root) {
      const { t, searchText } = SWBOT.i18n;
      const items = SWBOT.api.faq();
      const searchLabel = esc(t('resources.search'));
      root.innerHTML = `
        <h2 id="faq-title" class="${cls.h2}">${esc(t('resources.faq'))}</h2>
        <label class="resource-search" for="faq-search">
          <span>${searchLabel}</span>
          <input id="faq-search" name="faq-search" type="search" class="${cls.input}" />
        </label>
        <div id="faq-items"></div>`;
      const paint = (query) => {
        const terms = searchText(query).split(' ').filter(Boolean);
        const list = items.filter((item) => !terms.length || ['he', 'ar', 'en'].some((language) => {
          const content = searchText(SWBOT.api.resourceText(item.question, language) + ' ' +
            SWBOT.api.resourceText(item.answer, language));
          return terms.every((term) => content.includes(term));
        }));
        root.querySelector('#faq-items').innerHTML = list.length
          ? list.map((item) => SWBOT.resources.FAQItem.render(item)).join('')
          : `<p class="resource-empty ${cls.muted}" role="status">${esc(t('resources.empty'))}</p>`;
      };
      paint('');
      root.querySelector('#faq-search').oninput = (event) => paint(event.target.value);
    },
  };
})();
