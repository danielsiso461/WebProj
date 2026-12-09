window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.announcements = SWBOT.announcements || {};

  SWBOT.announcements.AnnouncementItem = {
    render(a) {
      return `
        <article class="${cls.card}">
          <div class="mb-1 flex items-center justify-between text-xs text-slate-500">
            <span class="rounded-full bg-indigo-50 px-2 py-0.5 text-indigo-700">${esc(a.category || 'כללי')}</span>
            <time>${esc(a.date || '')}</time>
          </div>
          <h3 class="font-bold">${esc(a.title)}</h3>
          <p class="mt-1 text-sm text-slate-600">${esc(a.body)}</p>
        </article>`;
    },
  };
})();
