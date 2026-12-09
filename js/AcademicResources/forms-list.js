window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.resources = SWBOT.resources || {};

  SWBOT.resources.FormsList = {
    render(root) {
      const { t } = SWBOT.i18n;
      const forms = SWBOT.api.forms().map((form) => ({
        title: form.id ? t(`resources.${form.id}.title`) : form.title,
        desc: form.id ? t(`resources.${form.id}.description`) : form.desc,
      }));
      root.innerHTML = `
        <h2 id="forms-title" class="${cls.h2}">${esc(t('resources.forms'))}</h2>
        <ul class="resource-form-list" role="list">
          ${forms.map((form) => `
            <li class="resource-form-row">
              <span class="resource-document" aria-hidden="true"></span>
              <div><h3>${esc(form.title)}</h3><p class="${cls.muted}">${esc(form.desc)}</p></div>
            </li>`).join('')}
        </ul>
        <a class="resource-official-link" href="https://w3.braude.ac.il/forms/" target="_blank" rel="noopener noreferrer">
          ${esc(t('resources.officialForms'))} <span class="resource-external-mark" aria-hidden="true"></span>
        </a>`;
    },
  };
})();
