window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.admin = SWBOT.admin || {};

  SWBOT.admin.ReportsExport = {
    toCsv(rows) {
      const cell = (value) => {
        let text = String(value);
        if (typeof value === 'string' && (/^\s*[=+@-]/u.test(text) || /^[\t\r\n]/.test(text))) text = "'" + text;
        return `"${text.replace(/"/g, '""')}"`;
      };
      return '\uFEFF' + rows.map((row) => row.map(cell).join(',')).join('\r\n');
    },
    download(filename, rows) {
      const blob = new Blob([SWBOT.admin.ReportsExport.toCsv(rows)], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    },
    render(root) {
      const { t } = SWBOT.i18n;
      root.innerHTML = `<button id="csv-export" type="button" class="${cls.btnGhost}">${esc(t('admin.exportCsv'))}</button>`;
      root.querySelector('#csv-export').onclick = () => {
        if (SWBOT.user.Auth.currentUser()?.role !== 'admin') return;
        const rows = [[t('admin.metric'), t('admin.value')], ...SWBOT.admin.UsageStatistics.reportRows()];
        SWBOT.admin.ReportsExport.download('usage-report.csv', rows);
      };
    },
  };
})();
