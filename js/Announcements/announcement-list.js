window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.announcements = SWBOT.announcements || {};

  SWBOT.announcements.AnnouncementList = {
    renderPage(root) {
      const { t } = SWBOT.i18n;
      const announcements = SWBOT.api.visibleAnnouncements();
      root.innerHTML = `
        <div class="information-page">
          <header class="information-heading"><h1 class="${cls.h1}">${esc(t('announcements'))}</h1></header>
          <div class="bulletin-list">
            ${announcements.length
              ? announcements.map((item) => SWBOT.announcements.AnnouncementItem.render(item)).join('')
              : `<p class="${cls.muted}">${esc(t('announcement.empty'))}</p>`}
          </div>
        </div>`;
    },
  };
})();
