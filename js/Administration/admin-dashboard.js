window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.admin = SWBOT.admin || {};

  function metrics(values) {
    const { number, t } = SWBOT.i18n;
    return `<dl class="admin-metrics">${values.map(([key, value]) => `
      <div>
        <dt>${esc(t('admin.overview.' + key))}</dt>
        <dd>${value === null ? '—' : esc(number(value, { maximumFractionDigits: 2 }))}</dd>
      </div>`).join('')}</dl>`;
  }

  SWBOT.admin.AdminDashboard = {
    render(root) {
      if (!SWBOT.user.Auth.canAccess('admin')) return;
      const { date, number, t } = SWBOT.i18n;
      const stats = SWBOT.admin.UsageStatistics.stats();
      const announcements = SWBOT.api.managedAnnouncements();
      const courses = SWBOT.api.courses();
      const programs = SWBOT.api.catalogCoverage();
      const lastRefresh = programs.map(({ retrievedAt }) => retrievedAt).filter(Boolean).sort().at(-1);
      root.innerHTML = `
        <div class="admin-overview">
          <section id="adm-stats" class="${cls.card}">
            <h2 class="${cls.h2}">${esc(t('admin.overview.activity'))}</h2>
            ${metrics([
              ['conversations', stats.conversations], ['questions', stats.chatMessages],
              ['feedback', stats.helpful + stats.unhelpful + stats.ratingsCount], ['rating', stats.averageRating],
              ['positive', stats.helpful], ['negative', stats.unhelpful],
            ])}
            <div class="admin-actions">
              <a class="${cls.btnGhost}" href="#/admin/analytics">${esc(t('admin.portal.analytics'))}</a>
              <a class="${cls.btnGhost}" href="#/admin/feedback">${esc(t('admin.portal.feedback'))}</a>
              <a class="${cls.btnGhost}" href="#/admin/reports">${esc(t('admin.portal.reports'))}</a>
            </div>
          </section>
          <section class="${cls.card}">
            <h2 class="${cls.h2}">${esc(t('admin.overview.content'))}</h2>
            ${metrics([
              ['announcements', announcements.length],
              ['activeAnnouncements', announcements.filter((entry) => SWBOT.api.announcementStatus(entry) === 'active').length],
              ['faq', SWBOT.api.managedFAQs().length],
              ['forms', SWBOT.api.managedForms().filter(({ published }) => published).length],
              ['courses', courses.length],
            ])}
            <div class="admin-actions">
              <a class="${cls.btnGhost}" href="#/admin/announcements">${esc(t('admin.portal.announcements'))}</a>
              <a class="${cls.btnGhost}" href="#/admin/faq">${esc(t('admin.portal.faq'))}</a>
              <a class="${cls.btnGhost}" href="#/admin/forms">${esc(t('admin.portal.forms'))}</a>
            </div>
          </section>
          <section class="${cls.card} admin-overview-catalog">
            <h2 class="${cls.h2}">${esc(t('admin.overview.coverage'))}</h2>
            <p class="${cls.muted}">${esc(t('admin.overview.coveragePartial'))}</p>
            <dl class="admin-metrics">${programs.map(({ department, academicYear, count }) => (
              `<div><dt>${esc(t('department.' + department))} · <bdi>${esc(academicYear)}</bdi></dt><dd>${esc(number(count))}</dd></div>`
            )).join('')}</dl>
            <div class="admin-actions">
              <a class="${cls.btnGhost}" href="#/admin/academic">${esc(t('admin.portal.academic'))}</a>
              <p class="${cls.muted}">${esc(t('admin.overview.lastRefresh'))} · ${esc(lastRefresh ? date(lastRefresh) : t('admin.overview.noDate'))}</p>
            </div>
          </section>
        </div>`;
    },
  };
})();
