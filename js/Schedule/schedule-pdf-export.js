window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t } = SWBOT.i18n;
  SWBOT.schedule = SWBOT.schedule || {};

  SWBOT.schedule.SchedulePDFExport = {
    render(root) {
      root.innerHTML = `
        <button type="button" id="pdf-export" class="${cls.btnGhost}" aria-describedby="schedule-export-help">${esc(t('schedule.exportButton'))}</button>
        <p id="schedule-export-help" class="${cls.muted}">${esc(t('schedule.exportHelp'))}</p>`;
      root.querySelector('#pdf-export').onclick = () => window.print();
    },
  };
})();
