window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t } = SWBOT.i18n;
  SWBOT.schedule = SWBOT.schedule || {};

  SWBOT.schedule.SchedulePDFExport = {
    render(root) {
      root.innerHTML = `
        <h2 class="${cls.h2}">${esc(t('schedule.exportTitle'))}</h2>
        <p class="mb-3 ${cls.muted}">${esc(t('schedule.exportHelp'))}</p>
        <button id="pdf-export" class="${cls.btn}">${esc(t('schedule.exportButton'))}</button>`;
      root.querySelector('#pdf-export').onclick = () => window.print();
    },
  };
})();
