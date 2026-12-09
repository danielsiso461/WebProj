window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.admin = SWBOT.admin || {};

  const views = [
    ['admin', 'overview', (root) => SWBOT.admin.AdminDashboard.render(root)],
    ['admin/announcements', 'announcements', (root) => SWBOT.announcements.Management.render(root)],
    ['admin/faq', 'faq', (root) => SWBOT.resources.FAQManagement.render(root)],
    ['admin/forms', 'forms', (root) => SWBOT.resources.FormsManagement.render(root)],
    ['admin/academic', 'academic', (root) => SWBOT.admin.DataManagement.render(root)],
    ['admin/feedback', 'feedback', (root) => SWBOT.admin.FeedbackManagement.render(root)],
    ['admin/analytics', 'analytics', (root) => SWBOT.admin.UsageStatistics.render(root)],
    ['admin/reports', 'reports', (root) => SWBOT.admin.ReportsExport.render(root)],
  ];

  function render(root, active, key, view) {
    if (!SWBOT.user.Auth.canAccess(active)) return;
    const { t } = SWBOT.i18n;
    const links = views.map(([route, label]) => (
      `<a href="#/${route}" ${route === active ? 'aria-current="page"' : ''}>${esc(t('admin.portal.' + label))}</a>`
    )).join('');
    root.innerHTML = `
      <div class="information-page admin-portal">
        <header class="information-heading">
          ${active === 'admin' ? '' : `<p class="admin-portal-parent">${esc(t('admin.title'))}</p>`}
          <h1 class="${cls.h1}">${esc(t('admin.portal.' + key))}</h1>
        </header>
        <nav class="admin-portal-nav" aria-label="${esc(t('admin.portal.navigation'))}">${links}</nav>
        <div id="admin-panel" class="admin-portal-panel"></div>
      </div>`;
    view(root.querySelector('#admin-panel'));
  }

  SWBOT.admin.routes = Object.fromEntries(views.map(([route, key, view]) => [
    route, (root) => render(root, route, key, view),
  ]));
})();
