window.SWBOT = window.SWBOT || {};

(function () {
  const { cls } = SWBOT.ui;
  SWBOT.admin = SWBOT.admin || {};

  SWBOT.admin.AdminDashboard = {
    render(root) {
      root.innerHTML = `
        <h1 class="${cls.h1}">ניהול המערכת</h1>
        <div class="grid gap-6 lg:grid-cols-2">
          <section id="adm-stats" class="${cls.card}"></section>
          <section id="adm-data" class="${cls.card}"></section>
        </div>`;
      SWBOT.admin.UsageStatistics.render(root.querySelector('#adm-stats'));
      SWBOT.admin.DataManagement.render(root.querySelector('#adm-data'));
    },
  };
})();
