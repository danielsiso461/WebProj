window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, searchText } = SWBOT.i18n;
  SWBOT.resources = SWBOT.resources || {};

  const views = {
    faq: {
      list: SWBOT.api.managedFAQs,
      save: SWBOT.api.saveFAQ,
      remove: SWBOT.api.deleteFAQ,
      publish: SWBOT.api.publishFAQ,
      fields: ['question', 'answer'],
      labels: ['question', 'answer'],
      addLabel: 'addFAQ',
      editLabel: 'editFAQ',
      listLabel: 'existingFAQ',
      searchLabel: 'search',
    },
    forms: {
      list: SWBOT.api.managedForms,
      save: SWBOT.api.saveForm,
      remove: SWBOT.api.deleteForm,
      publish: SWBOT.api.publishForm,
      fields: ['title', 'description'],
      labels: ['formTitle', 'description'],
      addLabel: 'addForm',
      editLabel: 'editForm',
      listLabel: 'existingForms',
      searchLabel: 'searchForms',
    },
  };

  const filters = () => ({ query: '', category: '', status: '', department: '' });
  for (const view of Object.values(views)) view.filters = filters();
  SWBOT.bus.on('auth:changed', () => {
    for (const view of Object.values(views)) {
      view.editing = null;
      view.filters = filters();
    }
  });

  function options(items, selected) {
    return items.map(([value, label]) =>
      `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(t(label))}</option>`).join('');
  }

  function categories() {
    return SWBOT.api.resourceCategories.map((key) => [key, 'resources.category.' + key]);
  }

  function textField(field, language, label, value, multiline, maxlength) {
    const name = field + (language === 'he' ? 'He' : 'Ar');
    const input = multiline
      ? `<textarea name="${name}" lang="${language}" dir="rtl" required maxlength="${maxlength}" rows="3" class="${cls.input}">${esc(value)}</textarea>`
      : `<input name="${name}" lang="${language}" dir="rtl" required maxlength="${maxlength}" class="${cls.input}" value="${esc(value)}" />`;
    return `<label class="block text-sm font-medium">${esc(t('resources.' + label))} · ${esc(t('resources.' + language))}${input}</label>`;
  }

  function renderEditor(root, kind, view, item) {
    const departments = SWBOT.user.Auth.departments.map((key) => [key, 'department.' + key]);
    root.innerHTML = `
      <h2 class="${cls.h2}">${esc(t('resources.' + (item ? view.editLabel : view.addLabel)))}</h2>
      <form id="${kind}-management-form" class="space-y-4" novalidate>
        <div class="grid gap-4 lg:grid-cols-2">
          ${['he', 'ar'].map((lang) => `<div class="space-y-3">
            ${view.fields.map((field, ix) => textField(field, lang, view.labels[ix], item?.[field][lang] ?? '',
              ix > 0, ix === 0 ? 250 : kind === 'faq' ? 4000 : 2000)).join('')}
          </div>`).join('')}
        </div>
        ${kind === 'forms' ? `<label class="block text-sm font-medium">${esc(t('resources.formUrl'))}
          <input name="url" type="url" maxlength="2048" dir="ltr" class="${cls.input}" value="${esc(item?.url ?? '')}" />
        </label>` : ''}
        <div class="grid gap-3 sm:grid-cols-3">
          <label class="block text-sm font-medium">${esc(t('resources.category'))}
            <select name="category" class="${cls.input}">${options(categories(), item?.category ?? 'general')}</select>
          </label>
          <label class="block text-sm font-medium">${esc(t('resources.department'))}
            <select name="department" class="${cls.input}">${options([['', 'resources.allDepartments'], ...departments], item?.department ?? '')}</select>
          </label>
          <label class="block text-sm font-medium">${esc(t('resources.status'))}
            <select name="published" class="${cls.input}">${options([['false', 'resources.draft'], ['true', 'resources.published']], String(item?.published ?? false))}</select>
          </label>
        </div>
        <p id="${kind}-management-error" role="alert" data-draft-message class="text-sm text-rose-700"></p>
        <div class="flex flex-wrap gap-2">
          <button type="submit" class="${cls.btn}">${esc(t('resources.save'))}</button>
          ${item ? `<button type="button" data-resource-cancel class="${cls.btnGhost}">${esc(t('resources.cancel'))}</button>` : ''}
        </div>
      </form>`;
    const form = root.querySelector('form');
    form.onsubmit = (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const input = {
        id: item?.id ?? null, category: data.get('category'), department: data.get('department') || null, published: data.get('published') === 'true',
      };
      for (const field of view.fields) {
        input[field] = { he: data.get(field + 'He'), ar: data.get(field + 'Ar') };
      }
      if (kind === 'forms') input.url = data.get('url');
      view.editing = null;
      const { error } = view.save(input);
      if (error) {
        view.editing = item?.id ?? null;
        const inline = root.querySelector('[role="alert"]');
        inline.dataset.draftMessage = error;
        inline.textContent = t(error);
      } else {
        SWBOT.ui.toastMessage('resources.saved');
      }
    };
  }

  function itemFor(record, view) {
    const title = SWBOT.api.resourceText(record[view.fields[0]]);
    const body = SWBOT.api.resourceText(record[view.fields[1]]);
    const department = t(record.department ? 'department.' + record.department : 'resources.allDepartments');
    const status = t(record.published ? 'resources.published' : 'resources.draft');
    const category = t('resources.category.' + record.category);
    const url = SWBOT.api.safeResourceUrl(record.url);
    return `<article class="border-b border-slate-200 py-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="break-words font-semibold" dir="auto">${esc(title)}</h3>
        <span class="admin-management-status" data-published="${record.published}">${esc(status)}</span>
      </div>
      <p class="${cls.muted} whitespace-pre-wrap break-words" dir="auto">${esc(body)}</p>
      <p class="${cls.muted} mt-1">${esc(category)} · ${esc(department)}</p>
      ${url ? `<a class="resource-official-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(t('resources.openForm'))}</a>` : ''}
      <div class="mt-2 flex flex-wrap gap-2">
        <button type="button" class="${cls.btnGhost}" data-resource-edit="${esc(record.id)}">${esc(t('resources.edit'))}</button>
        <button type="button" class="${cls.btnGhost}" data-resource-publish="${esc(record.id)}">${esc(t(record.published ? 'resources.unpublish' : 'resources.publish'))}</button>
        <button type="button" class="${cls.btnGhost}" data-resource-delete="${esc(record.id)}">${esc(t('resources.delete'))}</button>
      </div>
    </article>`;
  }

  function render(root, kind) {
    if (SWBOT.user.Auth.currentUser()?.role !== 'admin') {
      root.textContent = t('resources.permissionDenied');
      return;
    }
    const view = views[kind];
    const records = view.list();
    const error = SWBOT.api.resourceLoadError(kind);
    const current = records.find(({ id }) => id === view.editing);
    const filter = view.filters;
    root.innerHTML = `
      ${error ? `<p class="text-sm text-rose-700" role="alert">${esc(t(error))}</p>` : ''}
      <div class="grid items-start gap-4 xl:grid-cols-2">
        <section id="${kind}-management-editor" class="${cls.card}"></section>
        <section class="${cls.card}">
          <h2 class="${cls.h2}">${esc(t('resources.' + view.listLabel))}</h2>
          <label class="block text-sm font-medium">${esc(t('resources.' + view.searchLabel))}
            <input id="${kind}-management-search" name="search" type="search" dir="auto" class="${cls.input}" value="${esc(filter.query)}" />
          </label>
          <div class="grid gap-3 sm:grid-cols-2">
            <label class="block text-sm font-medium">${esc(t('resources.category'))}
              <select id="${kind}-management-category" class="${cls.input}">
                ${options([['', 'resources.allCategories'], ...categories()], filter.category)}
              </select>
            </label>
            <label class="block text-sm font-medium">${esc(t('resources.department'))}
              <select id="${kind}-management-department" class="${cls.input}">
                ${options([['', 'admin.activity.all'], ...SWBOT.user.Auth.departments.map((key) => [key, 'department.' + key])], filter.department)}
              </select>
            </label>
            <label class="block text-sm font-medium">${esc(t('resources.status'))}
              <select id="${kind}-management-status" class="${cls.input}">
                ${options([['', 'resources.allStatuses'], ['true', 'resources.published'], ['false', 'resources.draft']], filter.status)}
              </select>
            </label>
          </div>
          <div id="${kind}-management-list"></div>
        </section>
      </div>`;

    const editor = root.querySelector(`#${kind}-management-editor`);
    renderEditor(editor, kind, view, current);
    const list = root.querySelector(`#${kind}-management-list`);
    const search = root.querySelector(`#${kind}-management-search`);
    const category = root.querySelector(`#${kind}-management-category`);
    const status = root.querySelector(`#${kind}-management-status`);
    const department = root.querySelector(`#${kind}-management-department`);
    const redraw = () => {
      filter.query = search.value;
      filter.category = category.value;
      filter.status = status.value;
      filter.department = department.value;
      const query = searchText(filter.query);
      const filtered = records.filter((record) => (!filter.category || filter.category === record.category) &&
        (!filter.status || filter.status === String(record.published)) &&
        (!filter.department || filter.department === record.department) &&
        (!query || view.fields.some((field) => Object.values(record[field]).some((value) => searchText(value).includes(query)))));
      list.innerHTML = filtered.length ? filtered.map((item) => itemFor(item, view)).join('')
        : `<p role="status" class="${cls.muted} mt-3">${esc(t('resources.empty'))}</p>`;
    };
    search.oninput = redraw;
    category.onchange = redraw;
    status.onchange = redraw;
    department.onchange = redraw;
    redraw();
    editor.onclick = (event) => {
      if (!event.target.closest('[data-resource-cancel]')) return;
      view.editing = null;
      render(root, kind);
    };
    list.onclick = (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      const { resourceEdit, resourceDelete, resourcePublish } = button.dataset;
      const item = records.find(({ id }) => id === (resourceEdit || resourceDelete || resourcePublish));
      if (!item) return;
      if (resourceEdit) {
        view.editing = item.id;
        render(root, kind);
        root.querySelector('form input')?.focus();
        return;
      }
      const title = SWBOT.api.resourceText(item[view.fields[0]]);
      if (resourceDelete && !window.confirm(t('resources.confirmDelete', { title }))) return;
      const oldEditing = view.editing;
      if (resourceDelete && view.editing === item.id) view.editing = null;
      const { error: failure } = resourceDelete ? view.remove(item.id) : view.publish(item.id, !item.published);
      if (failure) view.editing = oldEditing;
      SWBOT.ui.toastMessage(failure || (resourceDelete ? 'resources.deleted' : 'resources.saved'));
    };
  }

  SWBOT.resources.FAQManagement = { render: (root) => render(root, 'faq') };
  SWBOT.resources.FormsManagement = { render: (root) => render(root, 'forms') };
})();
