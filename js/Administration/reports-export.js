window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const departments = ['softwareEngineering', 'computerScience', 'informationSystems'];
  const activityReports = ['usage', 'feedback', 'ratings', 'topics', 'departments'];
  const reportTypes = [...activityReports, 'announcements', 'faq', 'catalog'];
  const filenames = {
    usage: 'usage-report.csv',
    feedback: 'feedback-records.csv',
    ratings: 'topic-ratings.csv',
    topics: 'academic-topics.csv',
    departments: 'department-activity.csv',
    announcements: 'announcement-records.csv',
    faq: 'faq-records.csv',
    catalog: 'academic-catalog-summary.csv',
  };
  const defaults = { type: 'usage', start: '', end: '', department: '', topic: '', mode: '', kind: '' };
  let selection = { ...defaults };
  SWBOT.bus?.on('auth:changed', () => { selection = { ...defaults }; });
  SWBOT.admin = SWBOT.admin || {};

  const isAdmin = () => SWBOT.user.Auth.currentUser()?.role === 'admin';
  const t = (...args) => SWBOT.i18n.t(...args);
  const labels = (...keys) => keys.map((key) => t(key));

  function departmentLabel(department) {
    if (departments.includes(department)) return t(`department.${department}`);
    if (department === 'all') return t('report.allAudience');
    if (department === 'unknown') return t('report.unknownDepartment');
    return t('report.allDepartments');
  }

  function isInPeriod(date, { start, end }) {
    if (!start && !end) return true;
    const day = typeof date === 'string' ? date.slice(0, 10) : '';
    return Boolean(day && (!start || day >= start) && (!end || day <= end));
  }

  function feedbackRows(filters, ratingsOnly) {
    const records = SWBOT.cache.feedbackRecords(ratingsOnly ? { ...filters, kind: 'topic' } : filters);
    return [
      labels('report.date', 'auth.department', 'report.feedbackKind', 'report.topic', 'report.reaction', 'report.rating', 'admin.responseModes', 'report.comment'),
      ...records.map(({ createdAt, department, kind, topic, reaction, rating, responseModes, comment }) => [
        createdAt, departmentLabel(department || 'unknown'),
        t(kind === 'topic' ? 'admin.topicComment' : 'admin.answerComment'),
        t(`feedback.topic.${topic}`),
        reaction ? t(reaction === 'up' ? 'chat.helpful' : 'chat.notHelpful') : '',
        rating,
        responseModes.map(SWBOT.admin.ActivityFilters.modeLabel).join(' / '),
        comment,
      ]),
    ];
  }

  function announcementRows(filters) {
    const records = SWBOT.api.managedAnnouncements().filter((record) =>
      (!filters.department || record.department === filters.department) && isInPeriod(record.publicationDate, filters));
    return [
      labels('report.record', 'report.titleField', 'report.body', 'announcement.category', 'auth.department',
        'report.publicationDate', 'report.expirationDate', 'report.priority', 'report.status', 'report.origin'),
      ...records.map((record) => {
        const { title, body } = SWBOT.announcements.AnnouncementItem.display(record);
        return [
          record.id, title, body, t(`announcement.category.${record.category}`),
          departmentLabel(record.department), record.publicationDate, record.expirationDate,
          t(`announcement.priority.${record.priority}`),
          t(`announcement.status.${SWBOT.api.announcementStatus(record)}`),
          t(record.sample ? 'report.sample' : 'report.authored'),
        ];
      }),
    ];
  }

  function faqRows(filters) {
    const records = SWBOT.api.managedFAQs().filter((record) =>
      (!filters.department || record.department === filters.department) && isInPeriod(record.updatedAt || record.createdAt, filters));
    return [
      [
        ...labels('report.record', 'announcement.category', 'auth.department', 'report.status', 'report.updatedAt', 'report.origin'),
        ...['he', 'ar', 'en'].flatMap((language) => [
          t('report.languageField', { field: t('report.question'), language: t(`report.language.${language}`) }),
          t('report.languageField', { field: t('report.answer'), language: t(`report.language.${language}`) }),
        ]),
      ],
      ...records.map((record) => [
        record.id, t(`resources.category.${record.category}`), departmentLabel(record.department),
        t(record.published ? 'report.published' : 'report.draft'), record.updatedAt || record.createdAt,
        t(record.sample ? 'report.sample' : 'report.authored'),
        ...['he', 'ar', 'en'].flatMap((language) => [record.question[language], record.answer[language]]),
      ]),
    ];
  }

  function catalogRows({ department }) {
    const programs = SWBOT.api.catalogCoverage().filter((program) => !department || program.department === department);
    return [
      labels('auth.department', 'courses.curriculumYear', 'report.courseCount', 'report.verifiedCount', 'report.cachedCount',
        'report.unverifiedCount', 'report.missingCreditsCount', 'report.unverifiedAvailability', 'report.retrievedAt', 'report.source'),
      ...programs.map((program) => [
        departmentLabel(program.department), program.academicYear, program.count, program.verified, program.cached,
        program.unverified, program.missingCredits, program.unverifiedAvailability, program.retrievedAt, program.sourceUrl,
      ]),
    ];
  }

  function rows(type, filters = {}) {
    if (!isAdmin()) return [];
    switch (type) {
      case 'usage': return [labels('admin.metric', 'admin.value'), ...SWBOT.admin.UsageStatistics.reportRows(filters)];
      case 'feedback': return feedbackRows(filters, false);
      case 'ratings': return feedbackRows(filters, true);
      case 'topics': {
        const statistics = SWBOT.admin.UsageStatistics;
        return [labels('report.topic', 'report.replyCount'), ...statistics.topicRows(statistics.stats(filters))];
      }
      case 'departments': {
        const statistics = SWBOT.admin.UsageStatistics;
        const fullActivity = !filters.topic && !filters.mode;
        return [
          labels('auth.department', 'admin.activity.questions', ...(fullActivity ? ['admin.activity.conversations'] : [])),
          ...statistics.departmentRows(statistics.stats(filters), filters).map((row) => fullActivity ? row : row.slice(0, 2)),
        ];
      }
      case 'announcements': return announcementRows(filters);
      case 'faq': return faqRows(filters);
      case 'catalog': return catalogRows(filters);
      default: return [];
    }
  }

  function toCsv(rowsToEncode) {
    function cell(value) {
      let text = String(value ?? '');
      const formulaPrefix = /^[\s\p{Cf}\p{Cc}]*[=+@\-＝＋＠－]/u;
      const controlPrefix = /^[\s\p{Cf}]*[\t\r\n]/u;
      if (typeof value === 'string' && (formulaPrefix.test(text) || controlPrefix.test(text))) text = "'" + text;
      return `"${text.replace(/"/g, '""')}"`;
    }
    return '\uFEFF' + rowsToEncode.map((row) => row.map(cell).join(',')).join('\r\n');
  }

  function download(filename, rowsToSave) {
    if (!isAdmin()) return;
    const blob = new Blob([toCsv(rowsToSave)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function printableReport(root, filters) {
    if (!isAdmin()) return;
    const { date, number } = SWBOT.i18n;
    const statistics = SWBOT.admin.UsageStatistics;
    const stats = statistics.stats(filters);
    const { modeLabel } = SWBOT.admin.ActivityFilters;
    const metadata = [
      [t('report.generatedAt'), date(new Date())],
      [t('report.start'), filters.start ? date(filters.start) : t('report.anyDate')],
      [t('report.end'), filters.end ? date(filters.end) : t('report.anyDate')],
      [t('auth.department'), departmentLabel(filters.department)],
      [t('admin.activity.topic'), filters.topic ? t('feedback.topic.' + filters.topic) : t('admin.activity.all')],
      [t('admin.activity.mode'), filters.mode ? modeLabel(filters.mode) : t('admin.activity.all')],
      [t('admin.activity.kind'), filters.kind ? t(filters.kind === 'answer' ? 'admin.answerComment' : 'admin.topicComment') : t('admin.activity.all')],
    ];
    root.innerHTML = `
      <div class="admin-report-brand"><img src="assets/sw-bot-logo.svg" alt="">SW-BOT</div>
      <h1 class="${cls.h1}">${esc(t('report.usage'))}</h1>
      <p class="${cls.muted}">${esc(t('admin.activity.scope'))}</p>
      <dl class="admin-report-facts">${metadata.map(([key, value]) =>
        `<div><dt>${esc(key)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
      <dl class="admin-report-facts">${statistics.rows(stats, filters).map(([key, value]) =>
        `<div><dt>${esc(key)}</dt><dd>${esc(value == null ? t('report.unknown') : number(value, { maximumFractionDigits: 2 }))}</dd></div>`).join('')}</dl>
      ${statistics.charts(stats, filters, { summary: false, exportable: false })}`;
    window.print();
  }

  function render(root) {
    if (!isAdmin()) {
      root.replaceChildren();
      return;
    }
    root.innerHTML = `
      <div class="information-page admin-reports">
        <div class="admin-reports-screen">
          <form class="admin-statistics admin-report-form">
            <div class="admin-report-fields">
              <label>${esc(t('report.type'))}
                <select class="${cls.input}" name="type">${reportTypes.map((type) =>
                  `<option value="${type}">${esc(t(`report.${type}`))}</option>`).join('')}</select>
              </label>
              <label>${esc(t('auth.department'))}
                <select class="${cls.input}" name="department"></select>
              </label>
              <label>${esc(t('report.start'))}
                <input class="${cls.input}" type="date" name="start" aria-describedby="report-date-scope">
              </label>
              <label>${esc(t('report.end'))}
                <input class="${cls.input}" type="date" name="end" aria-describedby="report-date-scope">
              </label>
            </div>
            <div class="admin-report-fields" id="report-activity-filters">${SWBOT.admin.ActivityFilters.advancedFields(selection)}</div>
            <p id="report-date-scope" class="${cls.muted}"></p>
            <p id="report-message" class="${cls.muted}" role="status"></p>
            <div class="admin-report-actions">
              <button type="submit" class="${cls.btn}">${esc(t('report.download'))}</button>
              <button type="button" id="report-copy-filters" class="${cls.btnGhost}">${esc(t('report.useAnalyticsFilters'))}</button>
              <button type="button" id="print-usage-report" class="${cls.btnGhost}">${esc(t('report.print'))}</button>
            </div>
          </form>
        </div>
        <section class="admin-print-report"></section>
      </div>`;
    const form = root.querySelector('form');
    const { type, department, start, end, topic, mode, kind } = form.elements;
    const advanced = root.querySelector('#report-activity-filters');
    const copy = root.querySelector('#report-copy-filters');
    const message = root.querySelector('#report-message');
    const print = root.querySelector('#print-usage-report');
    const printArea = root.querySelector('.admin-print-report');
    for (const field of [type, start, end]) field.value = selection[field.name];

    function updateControls() {
      const choices = ['', ...departments];
      if (type.value === 'announcements') choices.push('all');
      if (activityReports.includes(type.value)) choices.push('unknown');
      const current = choices.includes(selection.department) ? selection.department : '';
      department.innerHTML = choices.map((choice) => `<option value="${choice}">${esc(departmentLabel(choice))}</option>`).join('');
      department.value = current;
      start.disabled = end.disabled = type.value === 'catalog';
      advanced.hidden = copy.hidden = !activityReports.includes(type.value);
      topic.disabled = mode.disabled = advanced.hidden;
      kind.disabled = advanced.hidden || !['usage', 'feedback'].includes(type.value);
      kind.closest('label').hidden = kind.disabled;
      print.hidden = type.value !== 'usage';
      root.querySelector('#report-date-scope').textContent = t(`report.dateScope.${activityReports.includes(type.value) ? 'activity' : type.value}`);
    }

    function filters() {
      return Object.fromEntries([...new FormData(form)].filter(([key]) => key !== 'type'));
    }

    function updateRange() {
      const { start: from, end: to } = filters();
      end.setCustomValidity(from && to && from > to ? t('report.invalidRange') : '');
    }

    updateControls();
    updateRange();
    form.onchange = (event) => {
      selection = Object.fromEntries([type, department, start, end, topic, mode, kind].map((field) => [field.name, field.value]));
      if (event.target === type) updateControls();
      updateRange();
      message.textContent = '';
      printArea.replaceChildren();
    };
    copy.onclick = () => {
      const active = SWBOT.admin.UsageStatistics.filters();
      selection = { ...defaults, ...active, type: type.value };
      for (const field of [start, end, topic, mode, kind]) field.value = selection[field.name];
      updateControls();
      updateRange();
      message.textContent = '';
      printArea.replaceChildren();
    };
    form.onsubmit = (event) => {
      event.preventDefault();
      if (!isAdmin() || !form.reportValidity()) return;
      const exportRows = rows(type.value, filters());
      if (exportRows.length <= 1) message.textContent = t('report.empty');
      download(filenames[type.value], exportRows);
    };
    print.onclick = () => {
      if (type.value === 'usage' && form.reportValidity()) printableReport(printArea, filters());
    };
  }

  SWBOT.admin.ReportsExport = { toCsv, download, rows, render };
})();
