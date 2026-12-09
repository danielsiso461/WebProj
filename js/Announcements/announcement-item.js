window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, lang, date } = SWBOT.i18n;
  SWBOT.announcements = SWBOT.announcements || {};

  function display(announcement) {
    const { original, translations, sample } = announcement;
    const category = SWBOT.api.announcementCategoryId(announcement.category);
    const current = lang();
    const hasText = original || Object.values(translations).some(Boolean);
    let language = current;
    let text = translations[current];
    const sources = sample ? [t('announcement.demo')] : [];
    if (sample && !hasText) {
      text = {
        title: t(`announcement.${announcement.id}.title`),
        body: t(`announcement.${announcement.id}.body`),
      };
    } else if (!text) {
      language = ['he', 'ar', 'en'].find((candidate) => translations[candidate]);
      text = original || translations[language];
      if (original) language = undefined;
      sources.push(t('announcement.original'));
    }
    return {
      category: SWBOT.api.announcementOptions.categories.includes(category) ? t(`announcement.category.${category}`) : category,
      title: text?.title ?? '',
      body: text?.body ?? '',
      source: sources.join(' · '),
      language,
    };
  }

  function departmentName(department) {
    return t(department === 'all' ? 'announcement.department.all' : 'department.' + department);
  }

  function actions(item, title) {
    const id = esc(item.id);
    const key = item.status === 'published' ? 'announcement.unpublish' : 'announcement.publish';
    return `
      <div class="bulletin-item-actions">
        <button type="button" class="${cls.btnGhost}" data-ann-edit="${id}"
          aria-label="${esc(t('announcement.editNamed', { title }))}">${esc(t('announcement.edit'))}</button>
        <button type="button" class="${cls.btnGhost}" data-ann-toggle="${id}"
          aria-label="${esc(t(key + 'Named', { title }))}">${esc(t(key))}</button>
        <button type="button" class="${cls.btnGhost} bulletin-delete" data-ann-delete="${id}"
          aria-label="${esc(t('announcement.deleteNamed', { title }))}">${esc(t('announcement.delete'))}</button>
      </div>`;
  }

  SWBOT.announcements.AnnouncementItem = {
    display,
    departmentName,
    render(announcement, editable = false) {
      const content = display(announcement);
      const status = editable ? SWBOT.api.announcementStatus(announcement) : '';
      const langAttr = content.language ? `lang="${esc(content.language)}"` : '';
      return `
        <article class="bulletin-entry ${editable ? 'bulletin-entry--managed' : ''}" data-category="${esc(SWBOT.api.announcementCategoryId(announcement.category))}">
          <div class="bulletin-meta">
            <span class="bulletin-category">${esc(content.category)}</span>
            ${announcement.department !== 'all' || editable ? `<span>${esc(departmentName(announcement.department))}</span>` : ''}
            ${announcement.publicationDate ? `<time datetime="${esc(announcement.publicationDate)}"><bdi>${esc(date(announcement.publicationDate))}</bdi></time>` : ''}
            ${announcement.priority === 'high' ? `<strong>${esc(t('announcement.priority.high'))}</strong>` : ''}
            ${editable ? `<span class="admin-management-status" data-published="${status === 'active'}">${esc(t('announcement.status.' + status))}</span>` : ''}
            ${editable && announcement.expirationDate ? `<span>${esc(t('announcement.expires', { date: date(announcement.expirationDate) }))}</span>` : ''}
          </div>
          <div class="bulletin-content">
            <h2 ${langAttr}><bdi>${esc(content.title)}</bdi></h2>
            <p class="bulletin-body" dir="auto" ${langAttr}>${esc(content.body)}</p>
            ${content.source ? `<span class="${cls.muted}">${esc(content.source)}</span>` : ''}
            ${editable ? actions(announcement, content.title) : ''}
          </div>
        </article>`;
    },
  };
})();
