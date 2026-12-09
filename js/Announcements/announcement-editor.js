window.SWBOT = window.SWBOT || {};

(function () {
  const { cls } = SWBOT.ui;
  SWBOT.announcements = SWBOT.announcements || {};

  SWBOT.announcements.AnnouncementEditor = {
    render(root) {
      root.innerHTML = `
        <form id="ann-form" class="${cls.card} space-y-3" aria-label="פרסום הודעה חדשה">
          <h2 class="${cls.h2}">פרסום הודעה</h2>
          <input name="title" required placeholder="כותרת" aria-label="כותרת" class="${cls.input}" />
          <textarea name="body" required rows="4" placeholder="תוכן ההודעה" aria-label="תוכן" class="${cls.input}"></textarea>
          <button class="${cls.btn}" type="submit">פרסם</button>
        </form>`;
      root.querySelector('#ann-form').onsubmit = (e) => {
        e.preventDefault();
        const f = e.target;
        const title = f.title.value.trim();
        const body = f.body.value.trim();
        if (!title || !body) return;
        SWBOT.cache.update((s) => {
          s.announcements.unshift({ id: 'u' + Date.now(), title, body, category: 'כללי', date: new Date().toISOString().slice(0, 10) });
        });
        SWBOT.ui.toast('ההודעה פורסמה');
      };
    },
  };
})();
