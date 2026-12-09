window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc, toastMessage } = SWBOT.ui;
  const { t, searchText } = SWBOT.i18n;
  SWBOT.announcements = SWBOT.announcements || {};

  const defaults = { query: '', department: '', status: '', from: '', through: '' };
  const filters = { ...defaults };
  SWBOT.bus.on('auth:changed', () => Object.assign(filters, defaults));

  function options(values, selected, label) {
    return values.map((value) => `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(label(value))}</option>`).join('');
  }

  function matches(record, item) {
    if (filters.department && record.department !== filters.department) return false;
    if (filters.status && filters.status !== record.status && filters.status !== SWBOT.api.announcementStatus(record)) return false;
    if (filters.from && (!record.publicationDate || record.publicationDate < filters.from)) return false;
    if (filters.through && (!record.publicationDate || record.publicationDate > filters.through)) return false;
    const query = searchText(filters.query);
    if (!query) return true;
    const authored = [...Object.values(record.translations), record.original].filter(Boolean);
    const text = [...authored, item.display(record)];
    return text.some(({ title, body }) => searchText(title).includes(query) || searchText(body).includes(query));
  }

  SWBOT.announcements.Management = {
    render(root) {
      if (SWBOT.user.Auth.currentUser()?.role !== 'admin') return;
      const { AnnouncementItem: item, AnnouncementEditor: editor } = SWBOT.announcements;
      const records = SWBOT.api.managedAnnouncements()
        .sort((a, b) => (b.publicationDate ?? '').localeCompare(a.publicationDate ?? '') ||
          (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
      root.innerHTML = `
        <div class="information-page">
          <div class="bulletin-layout bulletin-layout--editor">
            <section aria-labelledby="ann-records-title">
              <h2 id="ann-records-title" class="${cls.h2}">${esc(t('announcement.records'))}</h2>
              <div class="bulletin-filters ${cls.card}">
                <label for="announcement-search">${esc(t('announcement.search'))}</label>
                <input type="search" id="announcement-search" class="${cls.input}" dir="auto" value="${esc(filters.query)}" />
                <div class="bulletin-filter-grid">
                  <label>${esc(t('announcement.field.department'))}
                    <select id="announcement-department" class="${cls.input}">
                      ${options(['', 'all', ...SWBOT.user.Auth.departments], filters.department,
                        (value) => value ? item.departmentName(value) : t('announcement.anyDepartment'))}
                    </select>
                  </label>
                  <label>${esc(t('announcement.field.status'))}
                    <select id="announcement-status" class="${cls.input}">
                      ${options(['', 'draft', 'published', 'scheduled', 'active', 'expired'], filters.status,
                        (value) => value ? t('announcement.status.' + value) : t('announcement.anyStatus'))}
                    </select>
                  </label>
                  <label>${esc(t('announcement.from'))}
                    <input type="date" id="announcement-from" class="${cls.input}" dir="ltr" value="${esc(filters.from)}" />
                  </label>
                  <label>${esc(t('announcement.through'))}
                    <input type="date" id="announcement-through" class="${cls.input}" dir="ltr" value="${esc(filters.through)}" />
                  </label>
                </div>
              </div>
              <div id="ann-list" class="bulletin-list"></div>
            </section>
            <div id="ann-editor"></div>
          </div>
        </div>`;

      const list = root.querySelector('#ann-list');
      const editorSlot = root.querySelector('#ann-editor');
      const paintList = () => {
        if (filters.from && filters.through && filters.from > filters.through) {
          list.innerHTML = `<p class="bulletin-error" role="status">${esc(t('announcement.invalidDateRange'))}</p>`;
          return;
        }
        const shown = records.filter((record) => matches(record, item));
        list.innerHTML = shown.length
          ? shown.map((record) => item.render(record, true)).join('')
          : `<p class="${cls.muted}">${esc(t(records.length ? 'announcement.noMatches' : 'announcement.empty'))}</p>`;
      };
      paintList();
      editor.render(editorSlot, records);

      for (const [id, key] of [['search', 'query'], ['department', 'department'], ['status', 'status'], ['from', 'from'], ['through', 'through']]) {
        const field = root.querySelector('#announcement-' + id);
        field.addEventListener(id === 'search' ? 'input' : 'change', () => {
          filters[key] = field.value;
          paintList();
        });
      }

      list.onclick = (event) => {
        const button = event.target.closest('[data-ann-edit], [data-ann-toggle], [data-ann-delete]');
        if (!button) return;
        const { annEdit, annToggle, annDelete } = button.dataset;
        const record = records.find(({ id }) => id === (annEdit || annToggle || annDelete));
        if (!record) return;
        if (annEdit) {
          editor.edit(record.id);
          editor.render(editorSlot, records);
          editorSlot.querySelector('[name="titleHe"]').focus();
          return;
        }
        const willPublish = record.status === 'draft';
        const title = item.display(record).title;
        if (annDelete && !window.confirm(t('announcement.confirmDelete', { title }))) return;
        const result = annDelete ? SWBOT.api.removeAnnouncement(record.id) : SWBOT.api.setAnnouncementPublished(record.id, willPublish);
        toastMessage(result.error ?? (annDelete ? 'announcement.deleted' : willPublish ? 'announcement.published' : 'announcement.unpublished'));
      };
    },
  };
})();
