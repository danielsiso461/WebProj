window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.admin = SWBOT.admin || {};

  SWBOT.admin.UsageStatistics = {
    stats() {
      return {
        ...SWBOT.cache.usageStats(),
        announcements: SWBOT.announcements.AnnouncementList.all().length,
      };
    },
    rows() {
      const { t } = SWBOT.i18n;
      const stats = SWBOT.admin.UsageStatistics.stats();
      return [
        [t('admin.coursesSelected'), stats.coursesSelected],
        [t('admin.gradesEntered'), stats.gradesEntered],
        [t('admin.chatMessages'), stats.chatMessages],
        [t('admin.helpful'), stats.helpful],
        [t('admin.announcementsCount'), stats.announcements],
      ];
    },
    render(root) {
      const { t, number } = SWBOT.i18n;
      const rows = SWBOT.admin.UsageStatistics.rows();
      root.innerHTML = `
        <h2 class="${cls.h2}">${esc(t('admin.statistics'))}</h2>
        <dl class="grid grid-cols-2 gap-3">
          ${rows.map(([label, value]) => `<div class="rounded-lg bg-slate-50 p-3"><dt class="${cls.muted}">${esc(label)}</dt><dd class="text-2xl font-bold">${esc(number(value))}</dd></div>`).join('')}
        </dl>
        <div id="usage-export" class="mt-4"></div>`;
      SWBOT.admin.ReportsExport.render(root.querySelector('#usage-export'));
    },
  };
})();
