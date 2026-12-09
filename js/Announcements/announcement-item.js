window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.announcements = SWBOT.announcements || {};

  const categories = ['general', 'registration', 'exams', 'academic', 'career'];
  const legacyCategories = new Map([
    ['כללי', 'general'],
    ['הרשמה', 'registration'],
    ['מבחנים', 'exams'],
    ['אקדמי', 'academic'],
    ['קריירה', 'career'],
  ]);

  function categoryId(value) {
    return legacyCategories.get(value) || value || 'general';
  }

  function display(announcement) {
    const { t } = SWBOT.i18n;
    const category = categoryId(announcement.category);
    return {
      category: categories.includes(category) ? t(`announcement.category.${category}`) : category,
      title: announcement.sample ? t(`announcement.${announcement.id}.title`) : announcement.title,
      body: announcement.sample ? t(`announcement.${announcement.id}.body`) : announcement.body,
      source: t(announcement.sample ? 'announcement.demo' : 'announcement.original'),
    };
  }

  SWBOT.announcements.AnnouncementItem = {
    categories,
    categoryId,
    display,
    render(announcement, editable) {
      const { t, date } = SWBOT.i18n;
      const content = display(announcement);
      return `
        <article class="${cls.card}">
          <div class="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span class="rounded-full bg-indigo-50 px-2 py-0.5 text-indigo-700">${esc(content.category)}</span>
            ${announcement.date ? `<time datetime="${esc(announcement.date)}">${esc(date(announcement.date))}</time>` : ''}
          </div>
          <h3 class="font-bold" dir="auto">${esc(content.title)}</h3>
          <p class="mt-1 text-sm text-slate-600" dir="auto">${esc(content.body)}</p>
          <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
            <span class="${cls.muted}">${esc(content.source)}</span>
            ${editable ? `<button type="button" class="${cls.btnGhost}" data-ann-edit="${esc(announcement.id)}">${esc(t('announcement.edit'))}</button>` : ''}
          </div>
        </article>`;
    },
  };
})();
