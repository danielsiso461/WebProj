window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc, toastMessage } = SWBOT.ui;
  const { t } = SWBOT.i18n;
  SWBOT.announcements = SWBOT.announcements || {};
  let editingId = null;
  let errors = {};

  function reset() {
    editingId = null;
    errors = {};
  }

  SWBOT.bus.on('auth:changed', reset);

  function options(values, selected, label) {
    return values.map((value) => `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(label(value))}</option>`).join('');
  }

  function fieldError(field) {
    return `<p class="bulletin-error" id="ann-error-${field}" aria-live="polite"></p>`;
  }

  function textFields(field, name, language, text) {
    const { titleLimit, bodyLimit } = SWBOT.api.announcementOptions;
    const attrs = `dir="auto"${language ? ` lang="${language}"` : ''} aria-describedby="ann-error-${field}"`;
    return `
      <fieldset class="bulletin-editor-language">
        <legend>${esc(t('announcement.language.' + field))}</legend>
        <label>${esc(t('announcement.title'))}
          <input name="title${name}" ${attrs} maxlength="${titleLimit}" value="${esc(text?.title ?? '')}" class="${cls.input}" />
        </label>
        <label>${esc(t('announcement.body'))}
          <textarea name="body${name}" ${attrs} maxlength="${bodyLimit}" rows="3" class="${cls.input}">${esc(text?.body ?? '')}</textarea>
        </label>
        ${fieldError(field)}
      </fieldset>`;
  }

  function selectField(field, values, selected, label) {
    return `<label>${esc(t('announcement.field.' + field))}
      <select name="${field}" class="${cls.input}" aria-describedby="ann-error-${field}">${options(values, selected, label)}</select>
    </label>${fieldError(field)}`;
  }

  function dateField(field, value) {
    return `<label>${esc(t('announcement.field.' + field))}
      <input type="date" name="${field}" dir="ltr" value="${esc(value ?? '')}" class="${cls.input}" aria-describedby="ann-error-${field}" ${field === 'publicationDate' ? 'required' : ''} />
    </label>${fieldError(field)}`;
  }

  function localizedFields(item, language) {
    if (!item) return null;
    if (item.translations[language] || !item.sample || item.original || Object.values(item.translations).some(Boolean)) {
      return item.translations[language];
    }
    return {
      title: t(`announcement.${item.id}.title`, {}, language),
      body: t(`announcement.${item.id}.body`, {}, language),
    };
  }

  SWBOT.announcements.AnnouncementEditor = {
    edit(id) {
      editingId = id;
      errors = {};
    },
    render(root, announcements) {
      if (SWBOT.user.Auth.currentUser()?.role !== 'admin') return;
      const item = announcements.find(({ id }) => id === editingId);
      if (!item && editingId !== null) reset();

      const { statuses, priorities, categories } = SWBOT.api.announcementOptions;
      const countCategories = item?.category && !categories.includes(item.category) ? [...categories, item.category] : categories;
      root.innerHTML = `
        <form id="ann-form" class="bulletin-editor" aria-labelledby="ann-form-title" novalidate>
          <h2 id="ann-form-title" class="${cls.h2}">${esc(t(item ? 'announcement.editTitle' : 'announcement.createTitle'))}</h2>
          ${textFields('he', 'He', 'he', localizedFields(item, 'he'))}
          ${textFields('ar', 'Ar', 'ar', localizedFields(item, 'ar'))}
          ${item?.original ? textFields('original', 'Original', '', item.original) : ''}
          ${fieldError('content')}
          ${selectField('category', countCategories, item?.category ?? 'general',
            (value) => categories.includes(value) ? t('announcement.category.' + value) : value)}
          ${selectField('department', ['all', ...SWBOT.user.Auth.departments], item?.department ?? 'all',
            SWBOT.announcements.AnnouncementItem.departmentName)}
          ${dateField('publicationDate', item?.publicationDate ?? SWBOT.api.announcementToday())}
          ${dateField('expirationDate', item?.expirationDate)}
          ${selectField('priority', priorities, item?.priority ?? 'normal', (value) => t('announcement.priority.' + value))}
          ${selectField('status', statuses, item?.status ?? 'draft', (value) => t('announcement.status.' + value))}
          <p id="ann-error-form" class="bulletin-error" role="status"></p>
          <div class="bulletin-editor-actions">
            <button class="${cls.btn}" type="submit">${esc(t(item ? 'announcement.save' : 'announcement.create'))}</button>
            ${item ? `<button id="ann-cancel" type="button" class="${cls.btnGhost}">${esc(t('announcement.cancel'))}</button>` : ''}
          </div>
        </form>`;

      const form = root.querySelector('#ann-form');
      const paintErrors = () => {
        root.querySelectorAll('[id^="ann-error-"]').forEach((paragraph) => {
          const key = paragraph.id.slice('ann-error-'.length);
          paragraph.textContent = errors[key] ? t(errors[key]) : '';
          const fields = form.querySelectorAll(`[aria-describedby="${paragraph.id}"]`);
          fields.forEach((field) => field.setAttribute('aria-invalid', String(Boolean(errors[key]))));
        });
      };
      paintErrors();

      const cancel = root.querySelector('#ann-cancel');
      if (cancel) cancel.onclick = () => {
        reset();
        SWBOT.announcements.AnnouncementEditor.render(root, announcements);
      };

      form.onsubmit = (event) => {
        event.preventDefault();
        const fields = new FormData(form);
        const input = {
          translations: {
            he: { title: fields.get('titleHe'), body: fields.get('bodyHe') },
            ar: { title: fields.get('titleAr'), body: fields.get('bodyAr') },
          },
          original: item?.original ? { title: fields.get('titleOriginal'), body: fields.get('bodyOriginal') } : null,
          category: fields.get('category'),
          department: fields.get('department'),
          publicationDate: fields.get('publicationDate'),
          expirationDate: fields.get('expirationDate'),
          priority: fields.get('priority'),
          status: fields.get('status'),
        };
        reset();
        const result = SWBOT.api.saveAnnouncement(input, item?.id);
        if (!result.id) {
          editingId = item?.id ?? null;
          errors = result.errors ?? { form: result.error };
          paintErrors();
          const first = Object.keys(errors)[0];
          const invalid = form.querySelector(`[aria-describedby="ann-error-${first}"]`) ??
            (first === 'content' ? form.elements.titleHe : null);
          invalid?.focus();
          return;
        }
        toastMessage(item ? 'announcement.saved' : 'announcement.created');
      };
    },
  };
})();
