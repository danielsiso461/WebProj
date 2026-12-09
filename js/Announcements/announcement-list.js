window.SWBOT = window.SWBOT || {};

(function () {
  SWBOT.announcements = SWBOT.announcements || {};

  SWBOT.announcements.AnnouncementList = {
    all() {
      return [...(SWBOT.cache.get().announcements || []), ...SWBOT.api.announcements()];
    },
    renderPage(root) {
      root.innerHTML = `
        <h1 class="${SWBOT.ui.cls.h1}">הודעות</h1>
        <div class="grid gap-6 lg:grid-cols-3">
          <div id="ann-list" class="space-y-4 lg:col-span-2"></div>
          <div id="ann-editor"></div>
        </div>`;
      root.querySelector('#ann-list').innerHTML = SWBOT.announcements.AnnouncementList.all()
        .map((a) => SWBOT.announcements.AnnouncementItem.render(a))
        .join('');
      SWBOT.announcements.AnnouncementEditor.render(root.querySelector('#ann-editor'));
    },
  };
})();
