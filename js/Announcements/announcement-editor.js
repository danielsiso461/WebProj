window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.announcements = SWBOT.announcements || {};

  let editingId = null;
  let errors = {};

  function clearEditor() {
    editingId = null;
    errors = {};
  }

  SWBOT.bus.on('auth:changed', clearEditor);

  SWBOT.announcements.AnnouncementEditor = {
    edit(id) {
      editingId = id;
      errors = {};
    },
    render(root, announcements) {
      if (SWBOT.user.Auth.currentUser()?.role !== 'admin') return;

      const { t } = SWBOT.i18n;
      const item = announcements.find((entry) => entry.id === editingId);
      if (!item) editingId = null;
      const { categories, categoryId, display } = SWBOT.announcements.AnnouncementItem;
      const content = item ? display(item) : { title: '', body: '' };
      const selected = categoryId(item?.category);
      const title = t(item ? 'announcement.editTitle' : 'announcement.publishTitle');
      root.innerHTML = `
        <form id="ann-form" class="${cls.card} space-y-3" aria-labelledby="ann-form-title" novalidate>
          <h2 id="ann-form-title" class="${cls.h2}">${esc(title)}</h2>
          <label class="block">
            ${esc(t('announcement.title'))}
            <input name="title" required dir="auto" value="${esc(content.title)}" class="${cls.input}" aria-describedby="ann-title-error" />
          </label>
          <p id="ann-title-error" class="text-sm text-red-700" aria-live="polite"></p>
          <label class="block">
            ${esc(t('announcement.category'))}
            <select name="category" class="${cls.input}">
              ${categories.map((category) => `<option value="${category}" ${selected === category ? 'selected' : ''}>${esc(t(`announcement.category.${category}`))}</option>`).join('')}
            </select>
          </label>
          <label class="block">
            ${esc(t('announcement.body'))}
            <textarea name="body" required dir="auto" rows="4" class="${cls.input}" aria-describedby="ann-body-error">${esc(content.body)}</textarea>
          </label>
          <p id="ann-body-error" class="text-sm text-red-700" aria-live="polite"></p>
          <div class="flex flex-wrap gap-2">
            <button class="${cls.btn}" type="submit">${esc(t(item ? 'announcement.save' : 'announcement.publish'))}</button>
            ${item ? `<button id="ann-cancel" type="button" class="${cls.btnGhost}">${esc(t('announcement.cancel'))}</button>` : ''}
          </div>
        </form>`;

      const form = root.querySelector('#ann-form');
      const paintErrors = () => {
        for (const field of ['title', 'body']) {
          root.querySelector(`#ann-${field}-error`).textContent = errors[field] ? t(errors[field]) : '';
          form.elements[field].setAttribute('aria-invalid', Boolean(errors[field]));
        }
      };
      paintErrors();

      const cancel = root.querySelector('#ann-cancel');
      if (cancel) {
        cancel.onclick = () => {
          clearEditor();
          SWBOT.announcements.AnnouncementEditor.render(root, announcements);
        };
      }

      form.onsubmit = (event) => {
        event.preventDefault();
        if (SWBOT.user.Auth.currentUser()?.role !== 'admin') return;
        const title = form.elements.title.value.trim();
        const body = form.elements.body.value.trim();
        errors = {};
        if (!title) errors.title = 'announcement.titleRequired';
        if (!body) errors.body = 'announcement.bodyRequired';
        paintErrors();
        const invalid = Object.keys(errors)[0];
        if (invalid) {
          form.elements[invalid].focus();
          return;
        }

        const category = form.elements.category.value;
        const announcement = {
          id: item?.id || ('u' + crypto.getRandomValues(new Uint32Array(2)).join('-')),
          title,
          body,
          category,
          date: item?.date || new Date().toISOString().slice(0, 10),
        };
        clearEditor();
        SWBOT.cache.update((state) => {
          const index = state.announcements.findIndex((entry) => entry.id === announcement.id);
          if (index < 0) state.announcements.unshift(announcement);
          else state.announcements[index] = announcement;
        });
        SWBOT.ui.toastMessage(item ? 'announcement.saved' : 'announcement.published');
      };
    },
  };
})();
