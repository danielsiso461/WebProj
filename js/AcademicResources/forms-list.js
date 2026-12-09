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
        <h2 class="${cls.h2}">${esc(t('resources.forms'))}</h2>
        <ul class="divide-y divide-slate-100">
          ${forms.map((form) => `<li class="py-3"><div class="font-medium">${esc(form.title)}</div><div class="${cls.muted}">${esc(form.desc)}</div></li>`).join('')}
        </ul>`;
    },
  };
})();
