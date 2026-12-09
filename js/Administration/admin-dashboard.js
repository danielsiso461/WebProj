window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.admin = SWBOT.admin || {};

  SWBOT.admin.AdminDashboard = {
    render(root) {
      if (SWBOT.user.Auth.currentUser()?.role !== 'admin') return;
      const { t } = SWBOT.i18n;
      root.innerHTML = `
        <h1 class="${cls.h1}">${esc(t('admin.title'))}</h1>
        <div class="grid gap-6 lg:grid-cols-2">
          <section id="adm-stats" class="${cls.card}"></section>
          <section id="adm-data" class="${cls.card}"></section>
        </div>
        <a class="mt-4 inline-block ${cls.btnGhost}" href="#/announcements">${esc(t('admin.announcements'))}</a>`;
      SWBOT.admin.UsageStatistics.render(root.querySelector('#adm-stats'));
      SWBOT.admin.DataManagement.render(root.querySelector('#adm-data'));
    },
  };
})();
