window.SWBOT = window.SWBOT || {};

(function () {
  const { cls } = SWBOT.ui;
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
      root.innerHTML = `<button id="csv-export" class="${cls.btnGhost}">ייצוא דוח שימוש ל-CSV</button>`;
      root.querySelector('#csv-export').onclick = () => {
        const st = SWBOT.admin.UsageStatistics.stats();
        const rows = [['מדד', 'ערך'], ...Object.entries(st)];
        SWBOT.admin.ReportsExport.download('usage-report.csv', rows);
      };
    },
  };
})();
