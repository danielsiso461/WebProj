window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.resources = SWBOT.resources || {};

  SWBOT.resources.ResourcesPage = {
    render(root) {
      const { t } = SWBOT.i18n;
      root.innerHTML = `
        <div class="information-page">
          <header class="information-heading">
            <h1 class="${cls.h1}">${esc(t('resources.title'))}</h1>
            <p class="${cls.muted}">${esc(t('resources.provenance'))}</p>
          </header>
          <div class="resource-layout">
            <section id="res-faq" class="resource-section" aria-labelledby="faq-title"></section>
            <section id="res-forms" class="resource-section" aria-labelledby="forms-title"></section>
          </div>
        </div>`;
      SWBOT.resources.FAQList.render(root.querySelector('#res-faq'));
      SWBOT.resources.FormsList.render(root.querySelector('#res-forms'));
    },
  };
})();
