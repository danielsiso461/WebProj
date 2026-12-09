window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.resources = SWBOT.resources || {};

  SWBOT.resources.FormsList = {
    render(root) {
      const { t } = SWBOT.i18n;
      const forms = SWBOT.api.forms();
      root.innerHTML = `
        <h2 id="forms-title" class="${cls.h2}">${esc(t('resources.forms'))}</h2>
        ${forms.length ? '' : `<p class="resource-empty ${cls.muted}" role="status">${esc(t('resources.empty'))}</p>`}
        <ul class="resource-form-list" role="list">
          ${forms.map((form) => `
            <li class="resource-form-row">
              <span class="resource-document" aria-hidden="true"></span>
              <div>
                <h3 dir="auto">${esc(form.title)}</h3>
                <p class="${cls.muted} whitespace-pre-wrap" dir="auto">${esc(form.desc)}</p>
                <p class="text-xs text-slate-500">${esc(t(form.sample ? 'resources.sampleEntry' : 'resources.adminEntry'))}</p>
                ${form.url ? `<a class="resource-official-link" href="${esc(form.url)}" target="_blank" rel="noopener noreferrer">${esc(t('resources.openForm'))}</a>` : ''}
              </div>
            </li>`).join('')}
        </ul>
        <a class="resource-official-link" href="https://w3.braude.ac.il/forms/" target="_blank" rel="noopener noreferrer">
          ${esc(t('resources.officialForms'))} <span class="resource-external-mark" aria-hidden="true"></span>
        </a>`;
    },
  };
})();
