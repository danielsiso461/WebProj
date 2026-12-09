window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.admin = SWBOT.admin || {};

  SWBOT.admin.UsageStatistics = {
    stats() {
      const s = SWBOT.cache.get();
      return {
        coursesSelected: Object.keys(s.picks).length,
        gradesEntered: Object.keys(s.grades).length,
        chatMessages: s.chat.filter((m) => m.role === 'user').length,
        helpful: s.chat.filter((m) => m.feedback === 'up').length,
        announcements: (s.announcements || []).length + SWBOT.api.announcements().length,
      };
    },
    render(root) {
      const st = SWBOT.admin.UsageStatistics.stats();
      const rows = [
        ['קורסים שנבחרו', st.coursesSelected],
        ['ציונים שהוזנו', st.gradesEntered],
        ['הודעות בצ׳אט', st.chatMessages],
        ['תשובות שסומנו כמועילות', st.helpful],
        ['הודעות במערכת', st.announcements],
      ];
      root.innerHTML = `
        <h2 class="${cls.h2}">סטטיסטיקות שימוש</h2>
        <dl class="grid grid-cols-2 gap-3">
          ${rows.map(([k, v]) => `<div class="rounded-lg bg-slate-50 p-3"><dt class="${cls.muted}">${esc(k)}</dt><dd class="text-2xl font-bold">${v}</dd></div>`).join('')}
        </dl>
        <div id="usage-export" class="mt-4"></div>`;
      SWBOT.admin.ReportsExport.render(root.querySelector('#usage-export'));
    },
  };
})();
