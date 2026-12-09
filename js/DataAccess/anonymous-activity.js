window.SWBOT = window.SWBOT || {};

(function () {
  const KEY = 'swbot-activity-v1';
  const DEPARTMENTS = Object.freeze(['softwareEngineering', 'computerScience', 'informationSystems', 'unknown']);
  const TOPICS = Object.freeze(['recommendations', 'registration', 'credits', 'courseTypes', 'grades', 'exams', 'schedule',
    'prerequisites', 'courses', 'regulations', 'forms', 'general']);
  const MODES = Object.freeze(['ai', 'local', 'rule']);
  const TRACKED_MODES = [...MODES, 'unknown'];
  const DAY = /^\d{4}-\d{2}-\d{2}$/;
  let pending = [];

  function localDay(instant) {
    const date = new Date(instant);
    if (!Number.isFinite(date.getTime())) return '';
    const pad = (value) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  const departmentKey = (value) => DEPARTMENTS.includes(value) ? value : 'unknown';
  const topicKey = (value) => TOPICS.includes(value) ? value : 'general';
  const count = (value) => Number.isSafeInteger(value) && value > 0 ? value : 0;
  const counts = (keys, record) => Object.fromEntries(keys.map((key) => [key, count(record?.[key])]));

  function feedbackRecord(record) {
    const { kind, createdAt, rating, reaction } = record ?? {};
    if (typeof createdAt !== 'string' || !localDay(createdAt)) return null;
    if (kind === 'answer' ? !['up', 'down'].includes(reaction)
      : kind !== 'topic' || !Number.isInteger(rating) || rating < 1 || rating > 5) return null;
    return {
      kind,
      department: departmentKey(record.department),
      topic: topicKey(record.topic),
      createdAt: new Date(createdAt).toISOString(),
      responseModes: MODES.filter((mode) => Array.isArray(record.responseModes) && record.responseModes.includes(mode)),
      rating: kind === 'topic' ? rating : null,
      reaction: kind === 'answer' ? reaction : null,
      comment: (typeof record.comment === 'string' ? record.comment : '').slice(0, 500),
    };
  }

  function breakdown(value) {
    const entries = [];
    for (const topic of TOPICS) {
      for (const mode of TRACKED_MODES) {
        const key = `${topic}/${mode}`;
        const row = value?.[key];
        if (count(row?.questions)) entries.push([key, {
          questions: count(row.questions), unanswered: count(row.unanswered), aiFallbacks: count(row.aiFallbacks),
        }]);
      }
    }
    return Object.fromEntries(entries);
  }

  function read() {
    let data;
    try {
      const raw = localStorage.getItem(KEY);
      data = raw === null ? {} : JSON.parse(raw);
      if (!data || typeof data !== 'object' || Array.isArray(data)) return { days: {}, feedback: [], writable: false };
    } catch {
      return { days: {}, feedback: [], writable: false };
    }
    const days = {};
    for (const [key, value] of Object.entries(data?.days || {})) {
      const [day, department, extra] = key.split('/');
      if (extra !== undefined || !DAY.test(day) || !DEPARTMENTS.includes(department)) continue;
      days[key] = {
        questions: count(value?.questions), conversations: count(value?.conversations),
        topics: counts(TOPICS, value?.topics), modes: counts(MODES, value?.modes),
        unanswered: count(value?.unanswered), aiFallbacks: count(value?.aiFallbacks), breakdown: breakdown(value?.breakdown),
      };
    }
    return {
      days,
      feedback: Array.isArray(data?.feedback) ? data.feedback.map(feedbackRecord).filter(Boolean) : [],
      writable: true,
    };
  }

  function save(change, alwaysWarn = false) {
    const warn = alwaysWarn || pending.length === 0;
    pending.push(change);
    const { writable, ...data } = read();
    pending.forEach((update) => update(data));
    if (writable) {
      try {
        localStorage.setItem(KEY, JSON.stringify(data));
        pending = [];
        return true;
      } catch {
        // Retain pending records in memory so a later write can retry them.
      }
    }
    if (warn) SWBOT.ui?.toastMessage?.('app.storageError');
    return false;
  }

  const storageKey = (day, department) => `${day}/${department}`;
  function bucket(data, day, department) {
    return data.days[storageKey(day, department)] ??= {
      questions: 0, conversations: 0, topics: {}, modes: {}, unanswered: 0, aiFallbacks: 0, breakdown: {},
    };
  }

  function begin(department, newConversation) {
    department = departmentKey(department);
    const day = localDay(Date.now());
    save((data) => {
      const counter = bucket(data, day, department);
      counter.questions += 1;
      if (newConversation) counter.conversations += 1;
    });
    return { day, department };
  }

  function complete({ day, department }, { topic, mode, unanswered, aiUnavailable }) {
    topic = topicKey(topic);
    save((data) => {
      const counter = bucket(data, day, department);
      counter.topics[topic] = (counter.topics[topic] || 0) + 1;
      if (MODES.includes(mode)) counter.modes[mode] = (counter.modes[mode] || 0) + 1;
      if (unanswered) counter.unanswered += 1;
      if (aiUnavailable) counter.aiFallbacks += 1;
      const key = `${topic}/${MODES.includes(mode) ? mode : 'unknown'}`;
      const segment = counter.breakdown[key] ??= { questions: 0, unanswered: 0, aiFallbacks: 0 };
      segment.questions += 1;
      if (unanswered) segment.unanswered += 1;
      if (aiUnavailable) segment.aiFallbacks += 1;
    });
  }

  function submit(draft, studentId) {
    const record = feedbackRecord(draft);
    if (!record) return false;
    // Feedback comments are intentionally shared with the demo administrator.
    record.comment = record.comment.replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[…]');
    if (typeof studentId === 'string' && /^\d{4,}$/.test(studentId)) {
      const digits = [...studentId].map((digit) => {
        const arabic = String.fromCodePoint(0x660 + Number(digit));
        const persian = String.fromCodePoint(0x6f0 + Number(digit));
        return `[${digit}${arabic}${persian}]`;
      }).join('');
      record.comment = record.comment.replace(new RegExp(`(?<![0-9٠-٩۰-۹])${digits}(?![0-9٠-٩۰-۹])`, 'g'), '[…]');
    }
    return save((data) => { data.feedback.push(record); }, true);
  }

  function matches(day, department, { start, end, department: filter }) {
    return (!start || day >= start) && (!end || day <= end) && (!filter || department === filter);
  }

  function records(filters = {}) {
    if (SWBOT.user?.Auth.currentUser()?.role !== 'admin') return [];
    const { start, end, department, kind, reaction, rating, mode, topic } = filters;
    return snapshot().feedback.filter((record) => (
      matches(localDay(record.createdAt), record.department, { start, end, department })
      && (!kind || record.kind === kind)
      && (!reaction || record.reaction === reaction)
      && (!rating || record.rating === Number(rating))
      && (!topic || record.topic === topic)
      && (!mode || (mode === 'unknown' ? !record.responseModes.length : record.responseModes.includes(mode)))
    )).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  function snapshot() {
    const data = read();
    pending.forEach((update) => update(data));
    return data;
  }

  function usage(filters = {}) {
    if (SWBOT.user?.Auth.currentUser()?.role !== 'admin') return [];
    return Object.entries(snapshot().days).flatMap(([key, totals]) => {
      const [day, department] = key.split('/');
      return matches(day, department, filters) ? [{ day, department, ...totals }] : [];
    });
  }

  window.addEventListener?.('storage', (event) => {
    if (event.key === KEY || event.key === null) SWBOT.bus.emit('activity:changed');
  });

  SWBOT.activity = { DEPARTMENTS, TOPICS, MODES, begin, complete, submit, records, usage };
})();
