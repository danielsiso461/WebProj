window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.admin = SWBOT.admin || {};

  SWBOT.admin.ReportsExport = {
    toCsv(rows) {
      return '\uFEFF' + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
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
        const rows = [[t('admin.metric'), t('admin.value')], ...SWBOT.admin.UsageStatistics.rows()];
        SWBOT.admin.ReportsExport.download('usage-report.csv', rows);
      };
    },
  };
})();
