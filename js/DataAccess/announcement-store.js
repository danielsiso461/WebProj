window.SWBOT = window.SWBOT || {};

(function () {
  const KEY = 'swbot-admin-announcements-v1';
  const authoredLanguages = ['he', 'ar'];
  const categories = Object.freeze(['general', 'registration', 'exams', 'academic', 'career']);
  const priorities = Object.freeze(['normal', 'high']);
  const statuses = Object.freeze(['draft', 'published']);
  const titleLimit = 180;
  const bodyLimit = 6000;
  const oldCategories = new Map([
    ['כללי', 'general'],
    ['הרשמה', 'registration'],
    ['מבחנים', 'exams'],
    ['אקדמי', 'academic'],
    ['קריירה', 'career'],
  ]);
  const campusDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jerusalem', calendar: 'gregory', year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const isAdmin = () => SWBOT.user.Auth.currentUser()?.role === 'admin';
  const emptyTranslations = () => ({ he: null, ar: null, en: null });

  function today() {
    const date = Object.fromEntries(campusDate.formatToParts(new Date()).map(({ type, value }) => [type, value]));
    return `${date.year}-${date.month}-${date.day}`;
  }

  function validDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return false;
    const date = new Date(value + 'T00:00:00Z');
    return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
  }

  function categoryId(value) {
    return typeof value === 'string' && value ? oldCategories.get(value) || value : 'general';
  }

  function normalizeLegacy(item, sample) {
    if (!item || typeof item.id !== 'string' || !item.id || typeof item.title !== 'string' || typeof item.body !== 'string') return null;
    const publicationDate = validDate(item.date) ? item.date : null;
    return {
      id: item.id, translations: emptyTranslations(), original: sample ? null : { title: item.title, body: item.body },
      category: categoryId(item.category), department: 'all', status: 'published',
      publicationDate, expirationDate: null, priority: 'normal', sample,
      createdAt: null, updatedAt: null,
    };
  }

  function initialRecords() {
    const merged = new Map();
    for (const sample of SWBOT.api.announcements()) {
      const item = normalizeLegacy(sample, true);
      if (item) merged.set(item.id, item);
    }
    for (const legacy of SWBOT.cache.get().announcements) {
      const item = normalizeLegacy(legacy, false);
      if (item) merged.set(item.id, item);
    }
    return [...merged.values()];
  }

  function validStoredRecord(item) {
    const validOptionalText = (text) => text === null ||
      (typeof text?.title === 'string' && typeof text?.body === 'string');
    return item && typeof item.id === 'string' && item.id &&
      typeof item.category === 'string' && (item.department === 'all' || SWBOT.user.Auth.departments.includes(item.department)) &&
      statuses.includes(item.status) && priorities.includes(item.priority) &&
      (item.publicationDate === null || validDate(item.publicationDate)) &&
      (item.expirationDate === null || validDate(item.expirationDate)) &&
      (item.createdAt === null || typeof item.createdAt === 'string') &&
      typeof item.sample === 'boolean' && validOptionalText(item.original) &&
      ['he', 'ar', 'en'].every((language) => validOptionalText(item.translations?.[language]));
  }

  function load() {
    const raw = localStorage.getItem(KEY);
    if (raw === null) {
      const records = initialRecords();
      localStorage.setItem(KEY, JSON.stringify(records));
      return records;
    }
    const records = JSON.parse(raw);
    if (!Array.isArray(records) || records.some((entry) => !validStoredRecord(entry)) ||
        new Set(records.map(({ id }) => id)).size !== records.length) {
      throw new Error('Invalid stored announcements');
    }
    return records;
  }

  function announcementStatus(record, day = today()) {
    if (record.status !== 'published') return 'draft';
    if (record.publicationDate && record.publicationDate > day) return 'scheduled';
    if (record.expirationDate && record.expirationDate < day) return 'expired';
    return 'active';
  }

  function withDate(record) {
    return { ...record, date: record.publicationDate };
  }

  function readRecords() {
    try {
      return load();
    } catch {
      return initialRecords();
    }
  }

  function trimmed(value) {
    return typeof value === 'string' ? value.trim() : '';
  }

  function validateText(fields, required = false) {
    const title = trimmed(fields?.title);
    const body = trimmed(fields?.body);
    if (!title && !body && !required) return { value: null };
    if (!title) return { error: 'announcement.titleRequired' };
    if (!body) return { error: 'announcement.bodyRequired' };
    if (title.length > titleLimit || body.length > bodyLimit) return { error: 'announcement.contentTooLong' };
    return { value: { title, body } };
  }

  function validated(input, existing) {
    const errors = {};
    const translations = emptyTranslations();
    translations.en = existing?.translations.en ?? null;
    for (const language of authoredLanguages) {
      const result = validateText(input.translations?.[language]);
      if (result.error) errors[language] = result.error;
      translations[language] = result.value ?? null;
    }
    const original = existing?.original ? validateText(input.original ?? existing.original, true) : { value: null };
    if (original.error) errors.original = original.error;
    if (!translations.he && !translations.ar && !original.value && !Object.keys(errors).length) {
      errors.content = 'announcement.contentRequired';
    }
    const category = input.category;
    const department = input.department;
    const publicationDate = input.publicationDate;
    const expirationDate = input.expirationDate || null;
    const priority = input.priority || 'normal';
    const status = input.status;
    if (!categories.includes(category) && (!existing || category !== existing.category)) errors.category = 'announcement.invalidCategory';
    if (department !== 'all' && !SWBOT.user.Auth.departments.includes(department)) errors.department = 'announcement.invalidDepartment';
    if (!validDate(publicationDate)) errors.publicationDate = 'announcement.invalidDate';
    if (expirationDate && (!validDate(expirationDate) || expirationDate < publicationDate)) errors.expirationDate = 'announcement.invalidExpiration';
    if (!priorities.includes(priority)) errors.priority = 'announcement.invalidPriority';
    if (!statuses.includes(status)) errors.status = 'announcement.invalidStatus';
    if (Object.keys(errors).length) return { errors };
    return { fields: { translations, original: original.value, category, department, publicationDate, expirationDate, priority, status } };
  }

  function change(update) {
    if (!isAdmin()) return { error: 'auth.error.denied' };
    let result;
    try {
      const records = load();
      result = update(records);
      if (!result.id) return result;
      localStorage.setItem(KEY, JSON.stringify(records));
    } catch {
      return { error: 'app.storageError' };
    }
    SWBOT.bus.emit('data:changed', SWBOT.cache.get());
    return result;
  }

  Object.assign(SWBOT.api, {
    announcementOptions: { categories, priorities, statuses, titleLimit, bodyLimit },
    announcementCategoryId: categoryId,
    announcementToday: today,
    announcementStatus,
    managedAnnouncements() {
      return isAdmin() ? readRecords().map(withDate) : [];
    },
    visibleAnnouncements() {
      const profile = SWBOT.user.Auth.currentUser();
      if (!profile) return [];
      const day = today();
      return readRecords()
        .filter((record) => (record.department === 'all' || record.department === profile.department || profile.role === 'admin') &&
          announcementStatus(record, day) === 'active')
        .sort((a, b) => (b.publicationDate ?? '').localeCompare(a.publicationDate ?? '') ||
          Number(b.priority === 'high') - Number(a.priority === 'high') || (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
        .map(withDate);
    },
    saveAnnouncement(input, id = null) {
      return change((records) => {
        const index = id === null ? -1 : records.findIndex((record) => record.id === id);
        if (id !== null && index < 0) return { error: 'announcement.notFound' };
        const existing = records[index];
        const { errors, fields } = validated(input ?? {}, existing);
        if (errors) return { errors };
        const now = new Date().toISOString();
        const item = {
          ...fields, id: existing?.id ?? 'ann-' + crypto.getRandomValues(new Uint32Array(4)).join('-'),
          sample: existing?.sample ?? false, createdAt: existing?.createdAt ?? now, updatedAt: now,
        };
        if (existing) records[index] = item;
        else records.push(item);
        return { id: item.id };
      });
    },
    setAnnouncementPublished(id, published) {
      return change((records) => {
        if (typeof published !== 'boolean') return { error: 'announcement.invalidStatus' };
        const item = records.find((record) => record.id === id);
        if (!item) return { error: 'announcement.notFound' };
        if (published && !validDate(item.publicationDate)) return { error: 'announcement.invalidDate' };
        item.status = published ? 'published' : 'draft';
        item.updatedAt = new Date().toISOString();
        return { id };
      });
    },
    removeAnnouncement(id) {
      return change((records) => {
        const index = records.findIndex((record) => record.id === id);
        if (index < 0) return { error: 'announcement.notFound' };
        records.splice(index, 1);
        return { id };
      });
    },
  });

  window.addEventListener?.('storage', (event) => {
    if (event.key === KEY) SWBOT.bus.emit('data:changed', SWBOT.cache.get());
  });
})();
