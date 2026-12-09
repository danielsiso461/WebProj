window.SWBOT = window.SWBOT || {};

(function () {
  const api = SWBOT.api;
  const CATEGORIES = Object.freeze(['registration', 'courses', 'timetable', 'exams', 'grades', 'regulations', 'forms', 'general']);
  const CONFIG = {
    faq: {
      key: 'swbot-admin-faq-v1',
      fields: ['question', 'answer'],
      limits: [250, 4000],
      seed: api.faq,
      categories: ['registration', 'regulations', 'courses', 'grades', 'exams'],
    },
    forms: {
      key: 'swbot-admin-forms-v1',
      fields: ['title', 'description'],
      limits: [250, 2000],
      seed: api.forms,
      categories: ['exams', 'regulations', 'registration', 'courses'],
    },
  };
  const LANGUAGES = ['he', 'ar', 'en'];
  const isAdmin = () => SWBOT.user?.Auth.currentUser()?.role === 'admin';

  function safeUrl(value) {
    if (typeof value !== 'string' || value.length > 2048 || !/^https:\/\/[^/?#]/i.test(value) ||
        /[\p{White_Space}\p{Cc}\\]/u.test(value)) return null;
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && url.hostname && !url.username && !url.password ? url.href : null;
    } catch {
      return null;
    }
  }

  function localizedText(values, language = SWBOT.i18n.lang()) {
    return values?.[language] ?? values?.he ?? '';
  }

  function defaults(kind) {
    const config = CONFIG[kind];
    return config.seed().map((item, index) => {
      const entry = {
        id: item.id, category: config.categories[index], department: null,
        published: true, sample: true, createdAt: null, updatedAt: null,
      };
      config.fields.forEach((field) => {
        const labels = SWBOT.messages[`resources.${item.id}.${field}`];
        entry[field] = Object.fromEntries(LANGUAGES.map((language, ix) => [language, labels[ix]]));
      });
      if (kind === 'forms') entry.url = null;
      return entry;
    });
  }

  function validLocale(value, limit) {
    return value && typeof value.he === 'string' && value.he.trim().length > 0 && value.he.length <= limit &&
      typeof value.ar === 'string' && value.ar.trim().length > 0 && value.ar.length <= limit &&
      (value.en === undefined || (typeof value.en === 'string' && value.en.length <= limit));
  }

  function validDate(value) {
    return value === null || (typeof value === 'string' && !Number.isNaN(Date.parse(value)));
  }

  function validDepartment(value) {
    return value === null || SWBOT.user.Auth.departments.includes(value);
  }

  function validRecord(kind, item) {
    return item && typeof item.id === 'string' && item.id.length > 0 &&
      CATEGORIES.includes(item.category) && validDepartment(item.department) &&
      typeof item.published === 'boolean' && typeof item.sample === 'boolean' &&
      validDate(item.createdAt) && validDate(item.updatedAt) &&
      CONFIG[kind].fields.every((field, index) => validLocale(item[field], CONFIG[kind].limits[index])) &&
      (kind !== 'forms' || item.url === null || Boolean(safeUrl(item.url)));
  }

  function load(kind) {
    const key = CONFIG[kind].key;
    let raw;
    try { raw = localStorage.getItem(key); }
    catch { return { items: defaults(kind), error: 'resources.storageError' }; }
    if (raw === null) {
      const items = defaults(kind);
      try { localStorage.setItem(key, JSON.stringify(items)); }
      catch { return { items, error: 'resources.storageError' }; }
      return { items };
    }
    try {
      const items = JSON.parse(raw);
      if (!Array.isArray(items) || !items.every((item) => validRecord(kind, item)) ||
          new Set(items.map(({ id }) => id)).size !== items.length) {
        return { items: [], error: 'resources.storageError' };
      }
      return { items };
    } catch {
      return { items: [], error: 'resources.storageError' };
    }
  }

  function managed(kind) {
    return isAdmin() ? load(kind).items : [];
  }

  function published(kind) {
    const profile = SWBOT.user?.Auth.currentUser();
    return load(kind).items.filter((item) => item.published &&
      (item.department === null || item.department === profile?.department || profile?.role === 'admin'));
  }

  function write(kind, action) {
    if (!isAdmin()) return { error: 'resources.permissionDenied' };
    const { items, error } = load(kind);
    if (error) return { error };
    const result = action(items);
    if (result.error) return result;
    try {
      localStorage.setItem(CONFIG[kind].key, JSON.stringify(items));
    } catch {
      return { error: 'resources.storageError' };
    }
    SWBOT.bus.emit('data:changed', SWBOT.cache.get());
    return result;
  }

  function save(kind, input) {
    return write(kind, (items) => {
      if (!input || typeof input !== 'object') return { error: 'resources.invalidFields' };
      const editing = input.id !== null && input.id !== undefined;
      const index = editing ? items.findIndex(({ id }) => id === input.id) : -1;
      if (editing && index < 0) return { error: 'resources.missingRecord' };
      const current = items[index];
      const { fields, limits } = CONFIG[kind];
      const { category, department, published } = input;
      if (!CATEGORIES.includes(category) || !validDepartment(department) || typeof published !== 'boolean') {
        return { error: 'resources.invalidFields' };
      }
      const item = { category, department, published };
      let textChanged = !current;
      for (const [ix, field] of fields.entries()) {
        const values = {};
        for (const language of ['he', 'ar']) {
          values[language] = typeof input[field]?.[language] === 'string' ? input[field][language].trim() : '';
        }
        if (!validLocale(values, limits[ix])) return { error: 'resources.invalidFields' };
        const previous = current?.[field];
        if (values.he === previous?.he && values.ar === previous?.ar) {
          if (previous.en !== undefined) values.en = previous.en;
        } else {
          textChanged = true;
        }
        item[field] = values;
      }
      if (kind === 'forms') {
        const url = typeof input.url === 'string' ? input.url.trim() : '';
        item.url = safeUrl(url);
        if (!item.url && (url || !current || current.url)) return { error: 'resources.invalidUrl' };
      }
      item.sample = current?.sample === true && !textChanged && (kind !== 'forms' || current.url === item.url);
      const now = new Date().toISOString();
      item.updatedAt = now;
      item.createdAt = current ? current.createdAt : now;
      if (editing) {
        item.id = current.id;
        items[index] = item;
      } else {
        do {
          const token = Array.from(crypto.getRandomValues(new Uint32Array(4)), (word) => word.toString(16).padStart(8, '0')).join('');
          item.id = `${kind}-${token}`;
        } while (items.some(({ id }) => id === item.id));
        items.push(item);
      }
      return { id: item.id };
    });
  }

  function modify(kind, id, publication) {
    return write(kind, (items) => {
      const index = items.findIndex((item) => item.id === id);
      if (index < 0) return { error: 'resources.missingRecord' };
      if (publication === undefined) {
        items.splice(index, 1);
      } else if (typeof publication === 'boolean') {
        items[index] = { ...items[index], published: publication, updatedAt: new Date().toISOString() };
      } else {
        return { error: 'resources.invalidFields' };
      }
      return { id };
    });
  }

  Object.assign(api, {
    resourceCategories: CATEGORIES,
    resourceText: localizedText,
    safeResourceUrl: safeUrl,
    resourceLoadError: (kind) => isAdmin() && CONFIG[kind] ? load(kind).error : undefined,
    managedFAQs: () => managed('faq'),
    managedForms: () => managed('forms'),
    saveFAQ: (input) => save('faq', input),
    saveForm: (input) => save('forms', input),
    deleteFAQ: (id) => modify('faq', id),
    deleteForm: (id) => modify('forms', id),
    publishFAQ: (id, enabled) => typeof enabled === 'boolean' ? modify('faq', id, enabled) : { error: 'resources.invalidFields' },
    publishForm: (id, enabled) => typeof enabled === 'boolean' ? modify('forms', id, enabled) : { error: 'resources.invalidFields' },
    faq: () => published('faq').map((item) => ({
      ...item, q: localizedText(item.question), a: localizedText(item.answer),
    })),
    forms: () => published('forms').map((item) => ({
      ...item, title: localizedText(item.title), desc: localizedText(item.description), url: safeUrl(item.url),
    })),
  });

  window.addEventListener?.('storage', (event) => {
    if (event.key === null || Object.values(CONFIG).some(({ key }) => key === event.key)) {
      SWBOT.bus.emit('data:changed', SWBOT.cache.get());
    }
  });
})();
