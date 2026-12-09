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
        <article class="bulletin-entry" data-category="${esc(categoryId(announcement.category))}">
          <div class="bulletin-meta">
            <span class="bulletin-category">${esc(content.category)}</span>
            ${announcement.date ? `<time datetime="${esc(announcement.date)}"><bdi>${esc(date(announcement.date))}</bdi></time>` : ''}
          </div>
          <div class="bulletin-content">
            <h2><bdi>${esc(content.title)}</bdi></h2>
            <p class="bulletin-body" dir="auto">${esc(content.body)}</p>
            <span class="${cls.muted}">${esc(content.source)}</span>
          </div>
          ${editable ? `<button type="button" class="bulletin-edit ${cls.btnGhost}" data-ann-edit="${esc(announcement.id)}"
            aria-label="${esc(t('announcement.editNamed', { title: content.title }))}">${esc(t('announcement.edit'))}</button>` : ''}
        </article>`;
    },
  };
})();
