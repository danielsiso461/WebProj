window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.admin = SWBOT.admin || {};

  SWBOT.admin.AdminDashboard = {
    render(root) {
      if (SWBOT.user.Auth.currentUser()?.role !== 'admin') return;
      const { t } = SWBOT.i18n;
      root.innerHTML = `
        <div class="information-page">
          <header class="information-heading"><h1 class="${cls.h1}">${esc(t('admin.title'))}</h1></header>
          <div class="admin-layout">
            <section id="adm-stats" class="admin-statistics" aria-labelledby="adm-stats-title"></section>
            <div class="admin-tools">
              <a class="admin-announcements ${cls.btnGhost}" href="#/announcements">${esc(t('admin.announcements'))}</a>
              <section id="adm-data" class="admin-data" aria-labelledby="adm-data-title"></section>
            </div>
          </div>
        </div>`;
      SWBOT.admin.UsageStatistics.render(root.querySelector('#adm-stats'));
      SWBOT.admin.DataManagement.render(root.querySelector('#adm-data'));
    },
  };
})();
