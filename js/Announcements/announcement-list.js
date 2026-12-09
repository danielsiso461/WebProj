window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.announcements = SWBOT.announcements || {};

  SWBOT.announcements.AnnouncementList = {
    all() {
      const authored = SWBOT.cache.get().announcements;
      const edited = new Set(authored.map((item) => item.id));
      const samples = SWBOT.api.announcements()
        .filter((item) => !edited.has(item.id))
        .map((item) => ({ ...item, sample: true }));
      return [...authored, ...samples];
    },
    renderPage(root) {
      const { t } = SWBOT.i18n;
      const admin = SWBOT.user.Auth.currentUser()?.role === 'admin';
      const announcements = SWBOT.announcements.AnnouncementList.all();
      root.innerHTML = `
        <div class="information-page">
          <header class="information-heading"><h1 class="${cls.h1}">${esc(t('announcements'))}</h1></header>
          <div class="bulletin-layout ${admin ? 'bulletin-layout--editor' : ''}">
            <div id="ann-list" class="bulletin-list"></div>
            ${admin ? '<div id="ann-editor"></div>' : ''}
          </div>
        </div>`;

      const list = root.querySelector('#ann-list');
      list.innerHTML = announcements.length
        ? announcements.map((item) => SWBOT.announcements.AnnouncementItem.render(item, admin)).join('')
        : `<p class="${cls.muted}">${esc(t('announcement.empty'))}</p>`;
      if (!admin) return;

      const editor = SWBOT.announcements.AnnouncementEditor;
      const slot = root.querySelector('#ann-editor');
      editor.render(slot, announcements);
      list.onclick = (event) => {
        const button = event.target.closest('[data-ann-edit]');
        if (button) {
          editor.edit(button.dataset.annEdit);
          editor.render(slot, announcements);
          slot.querySelector('[name="title"]').focus();
        }
      };
    },
  };
})();
