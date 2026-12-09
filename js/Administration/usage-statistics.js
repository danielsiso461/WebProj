window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, date, number } = SWBOT.i18n;
  SWBOT.admin = SWBOT.admin || {};

  const { render: chart } = SWBOT.admin.AnalyticsCharts;
  const activityLabel = (key) => t('admin.activity.' + key);
  const topicLabel = (key) => t(key === 'unknown' ? 'admin.activity.unattributed' : 'feedback.topic.' + key);
  const ADMIN = () => SWBOT.user.Auth.currentUser()?.role === 'admin';
  const departmentLabel = (key) => t(key === 'unknown' ? 'admin.activity.departmentUnknown' : 'department.' + key);
  const modeLabel = (key) => t(key === 'ai' ? 'admin.activity.liveReplies' : key === 'unknown' ? 'admin.activity.modeUnknown' : 'admin.mode.' + key);

  function selectField(label, name, options, filters) {
    return `<label class="block text-sm">${esc(t(label))}
      <select name="${name}" class="${cls.input}">
        <option value="">${esc(t('admin.activity.all'))}</option>
        ${options.map(([value, label]) => `<option value="${esc(value)}" ${String(value) === filters[name] ? 'selected' : ''}>${esc(label)}</option>`).join('')}
      </select>
    </label>`;
  }

  function dateField(name, label, filters) {
    return `<label class="block text-sm">${esc(t(label))}
      <input name="${name}" class="${cls.input}" type="date" value="${esc(filters[name] || '')}" />
    </label>`;
  }

  const ActivityFilters = {
    departmentLabel,
    modeLabel,
    selectField,
    fields(filters) {
      return [
        dateField('start', 'admin.activity.from', filters),
        dateField('end', 'admin.activity.to', filters),
        selectField('admin.activity.department', 'department', SWBOT.activity.DEPARTMENTS.map((key) => [key, departmentLabel(key)]), filters),
      ].join('');
    },
    advancedFields(filters) {
      return [
        selectField('admin.activity.topic', 'topic', SWBOT.activity.TOPICS.map((topic) => [topic, topicLabel(topic)]), filters),
        selectField('admin.activity.mode', 'mode', SWBOT.activity.MODES.map((mode) => [mode, modeLabel(mode)]), filters),
        selectField('admin.activity.kind', 'kind', [['answer', t('admin.answerComment')], ['topic', t('admin.topicComment')]], filters),
      ].join('');
    },
    buttons() {
      return `<div class="flex flex-wrap gap-2">
        <button type="submit" class="${cls.btn}">${esc(t('admin.activity.apply'))}</button>
        <button type="reset" class="${cls.btnGhost}">${esc(t('admin.activity.resetFilters'))}</button>
      </div>`;
    },
    bind(form, apply, reset) {
      const end = form.elements.namedItem('end');
      const clearError = () => end.setCustomValidity('');
      form.addEventListener('input', clearError);
      form.onsubmit = (event) => {
        event.preventDefault();
        const filters = Object.fromEntries(new FormData(form));
        if (filters.start && filters.end && filters.start > filters.end) {
          end.setCustomValidity(t('admin.activity.invalidDates'));
          end.reportValidity();
          return;
        }
        apply(filters);
      };
      form.onreset = (event) => {
        event.preventDefault();
        reset();
      };
    },
  };

  const dayLength = 86_400_000;
  const dateKey = (ms) => new Date(ms).toISOString().slice(0, 10);

  function rangeDates(length) {
    const today = new Date();
    const local = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    return [dateKey(local - (length - 1) * dayLength), dateKey(local)];
  }

  function bindPresets(form) {
    const { preset, start, end } = form.elements;
    if (!preset) return;
    preset.onchange = () => {
      if (preset.value === 'custom') {
        start.focus();
        return;
      }
      [start.value, end.value] = preset.value ? rangeDates(Number(preset.value)) : ['', ''];
    };
    for (const input of [start, end]) input.onchange = () => { preset.value = 'custom'; };
  }

  function trend(stats, filters, showConversations) {
    const days = Object.keys(stats.questionsByDate).sort();
    const weekly = (Date.parse(filters.end || days.at(-1)) - Date.parse(filters.start || days[0])) / dayLength > 31;
    const group = (instant) => weekly ? instant - ((new Date(instant).getUTCDay() + 6) % 7) * dayLength : instant;
    const counts = new Map();
    for (const day of days) {
      const instant = Date.parse(day);
      if (!Number.isFinite(instant)) continue;
      const key = group(instant);
      const row = counts.get(key) || [0, 0];
      row[0] += stats.questionsByDate[day];
      row[1] += stats.conversationsByDate[day] || 0;
      counts.set(key, row);
    }
    const observed = [...counts.keys()].sort((a, b) => a - b);
    const first = filters.start ? group(Date.parse(filters.start)) : observed[0];
    const last = filters.end ? group(Date.parse(filters.end)) : observed.at(-1);
    const step = dayLength * (weekly ? 7 : 1);
    if (observed.length && (last - first) / step <= 104) {
      for (let instant = first; instant <= last; instant += step) if (!counts.has(instant)) counts.set(instant, [0, 0]);
    }
    const rows = [...counts].sort(([a], [b]) => a - b);
    const format = new Intl.DateTimeFormat(SWBOT.i18n.lang?.() || 'en', { month: 'short', day: 'numeric', timeZone: 'UTC', calendar: 'gregory' });
    return {
      id: 'questions', title: activityLabel('activityOverTime'), type: 'line',
      description: activityLabel(weekly ? 'weekly' : 'daily'),
      labels: rows.map(([instant]) => date(dateKey(instant))),
      axisLabels: rows.map(([instant]) => format.format(instant)),
      positions: rows.length > 1 ? rows.map(([instant]) => (instant - rows[0][0]) / (rows.at(-1)[0] - rows[0][0])) : undefined,
      series: [
        { label: activityLabel('questions'), values: rows.map(([, row]) => row[0]) },
        ...(showConversations ? [{ label: activityLabel('conversations'), values: rows.map(([, row]) => row[1]) }] : []),
      ],
    };
  }

  function grouped(id, title, type, rows, entries, description, detail) {
    return {
      id, title: t(title), type, labels: rows.map(([label]) => label), description, detail,
      series: entries.map(([label, color], index) => ({ label: t(label), color, values: rows.map((row) => row[index + 1]) })),
    };
  }

  const single = (id, title, type, rows, measure, description) =>
    grouped(id, title, type, rows, [[measure]], description);

  function coverage(department) {
    const programs = (SWBOT.api?.catalogCoverage?.() || []).filter((program) => !department || department === program.department);
    const rows = programs.map((entry) => [departmentLabel(entry.department), entry.verified, entry.cached, entry.unverified]);
    const detail = programs.map((entry) => [
      ['admin.activity.courseTotal', entry.count], ['admin.activity.unconfirmedAvailability', entry.unverifiedAvailability],
    ].map(([key, count]) => t(key, { count: number(count) })).join(' · '));
    return grouped('coverage', 'admin.activity.coverage', 'stacked', rows, [
      ['admin.activity.statusVerified'], ['admin.activity.statusCached'], ['admin.activity.statusPartial'],
    ], activityLabel('coverageNote'), detail);
  }

  function issueChart(stats) {
    const rows = Object.entries(stats.issues).map(([topic, { unanswered, negative, low }]) => [topicLabel(topic), unanswered, negative, low]);
    const total = ([, ...values]) => values.reduce((sum, count) => sum + count, 0);
    rows.sort((a, b) => total(b) - total(a));
    return grouped('issues', 'admin.activity.problemTopics', 'horizontal', rows, [
      ['admin.unanswered'], ['admin.unhelpful', '#ab3851'], ['admin.activity.lowRatings', '#a45613'],
    ], activityLabel('problemNote'));
  }

  function metricRows(metrics) {
    return `<dl class="admin-metrics">${metrics.map(([label, value]) =>
      `<div><dt>${esc(label)}</dt><dd><bdi>${esc(value)}</bdi></dd></div>`).join('')}</dl>`;
  }

  let currentFilters = {};
  let activeCharts;
  SWBOT.bus?.on('auth:changed', () => { currentFilters = {}; activeCharts = null; });
  SWBOT.bus?.on('activity:changed', () => {
    if (activeCharts?.isConnected && ADMIN()) activeCharts.innerHTML = UsageStatistics.charts(UsageStatistics.stats(currentFilters), currentFilters);
  });

  const UsageStatistics = {
    filters: () => ({ ...currentFilters }),
    stats(filters = {}) {
      return {
        ...SWBOT.cache.usageStats(filters),
        announcements: SWBOT.api?.managedAnnouncements?.().length || 0,
      };
    },
    rows(stats = UsageStatistics.stats(), filters = {}) {
      const session = filters.start || filters.end || filters.department || filters.topic || filters.mode || filters.kind ? [] : [
        [t('admin.coursesSelected'), stats.coursesSelected],
        [t('admin.gradesEntered'), stats.gradesEntered],
        [t('admin.announcementsCount'), stats.announcements],
      ];
      return [
        ...(!filters.topic && !filters.mode ? [[t('admin.activity.conversations'), stats.conversations]] : []),
        [t('admin.activity.questions'), stats.chatMessages],
        [t('admin.helpful'), stats.helpful],
        [t('admin.unhelpful'), stats.unhelpful],
        [t('admin.unanswered'), stats.unanswered],
        [t('admin.ratingsCount'), stats.ratingsCount],
        [t('admin.averageRating'), stats.averageRating],
        ...session,
      ];
    },
    ratingRows(stats) {
      return stats.ratingDistribution.map((count, index) => [t('admin.ratingBucket', { rating: number(index + 1) }), count]);
    },
    topicRows(stats) {
      return Object.entries(stats.topics).sort((a, b) => b[1] - a[1])
        .map(([topic, count]) => [topicLabel(topic), count]);
    },
    departmentRows(stats, filters = {}) {
      return SWBOT.activity.DEPARTMENTS
        .filter((key) => (!filters.department || filters.department === key) && (key !== 'unknown' || stats.questionsByDepartment[key]))
        .map((key) => [departmentLabel(key), stats.questionsByDepartment[key] || 0, stats.conversationsByDepartment[key] || 0]);
    },
    modeRows(stats, { includeUnanswered = true } = {}) {
      return [
        ...Object.entries(stats.modes).map(([mode, count]) => [modeLabel(mode), count]),
        [t('admin.aiFallbacks'), stats.aiFallbacks],
        ...(includeUnanswered ? [[t('admin.unanswered'), stats.unanswered]] : []),
      ];
    },
    reportRows(filters = {}) {
      const stats = UsageStatistics.stats(filters);
      return [
        ...UsageStatistics.rows(stats, filters),
        ...UsageStatistics.ratingRows(stats),
        ...UsageStatistics.topicRows(stats),
        ...UsageStatistics.modeRows(stats, { includeUnanswered: false }),
      ].map(([label, value]) => [label, value ?? t('admin.noRatings')]);
    },
    charts(stats, filters = {}, { summary = true, overview = false, exportable = !overview } = {}) {
      const fullActivity = !filters.topic && !filters.mode;
      const average = stats.averageRating === null ? t('admin.noRatings')
        : t('admin.ratingValue', { rating: number(stats.averageRating, { maximumFractionDigits: 2 }) });
      const totalReactions = stats.helpful + stats.unhelpful;
      const positiveShare = totalReactions
        ? t('admin.activity.positiveShare', { share: number(stats.helpful / totalReactions, { style: 'percent' }) })
        : '';
      const specs = [
        trend(stats, filters, fullActivity),
        single('topics', 'admin.topics', 'horizontal', UsageStatistics.topicRows(stats), 'admin.activity.questions'),
        single('ratings', 'admin.ratingDistribution', 'vertical', UsageStatistics.ratingRows(stats), 'admin.ratingsCount',
          `${average} · ${t('admin.activity.resultCount', { count: number(stats.ratingsCount) })}`),
        grouped('reactions', 'admin.activity.reactions', 'vertical', [
          [activityLabel('answerReactions'), stats.helpful, stats.unhelpful],
        ], [['admin.helpful', '#087b74'], ['admin.unhelpful', '#ab3851']], positiveShare),
      ];
      if (!overview) specs.push(
        single('modes', 'admin.responseModes', 'horizontal', UsageStatistics.modeRows(stats), 'admin.activity.replyEvents', activityLabel('modeNote')),
        grouped('departments', 'admin.activity.questionsByDepartment', 'horizontal', UsageStatistics.departmentRows(stats, filters),
          [['admin.activity.questions'], ...(fullActivity ? [['admin.activity.conversations']] : [])]),
        coverage(filters.department),
        issueChart(stats),
      );
      const metrics = [
        [activityLabel('questions'), number(stats.chatMessages)],
        ...(fullActivity ? [[activityLabel('conversations'), number(stats.conversations)]] : []),
        [t('admin.ratingsCount'), number(stats.ratingsCount)], [t('admin.averageRating'), average],
      ];
      return `${summary ? metricRows(metrics) : ''}
        ${fullActivity ? '' : `<p class="${cls.muted}">${esc(activityLabel('segmentedScope'))}</p>`}
        <div class="analytics-grid">${specs.map((spec) => chart({ ...spec, exportable })).join('')}</div>`;
    },
    render(root) {
      if (!ADMIN()) { root.innerHTML = ''; return; }
      root.innerHTML = `<div class="space-y-4">
        <p class="${cls.muted}">${esc(t('admin.activity.scope'))}</p>
        <form id="analytics-filters" class="${cls.card} space-y-3">
          <div class="admin-analytics-filters">
            <label class="block text-sm">${esc(activityLabel('dateRange'))}
              <select name="preset" class="${cls.input}">
                ${[['', 'allDates'], ['7', 'last7'], ['30', 'last30'], ['custom', 'customDates']].map(([value, label]) =>
                  `<option value="${value}" ${(currentFilters.preset || '') === value ? 'selected' : ''}>${esc(activityLabel(label))}</option>`).join('')}
              </select>
            </label>
            ${ActivityFilters.fields(currentFilters)}${ActivityFilters.advancedFields(currentFilters)}
          </div>
          <p class="${cls.muted}">${esc(activityLabel('filterScope'))}</p>
          ${ActivityFilters.buttons()}
        </form>
        <div id="analytics-charts" class="space-y-4"></div>
      </div>`;
      activeCharts = root.querySelector('#analytics-charts');
      const update = () => { activeCharts.innerHTML = UsageStatistics.charts(UsageStatistics.stats(currentFilters), currentFilters); };
      update();
      const form = root.querySelector('form');
      bindPresets(form);
      ActivityFilters.bind(form, (filters) => {
        currentFilters = filters;
        update();
      }, () => {
        currentFilters = {};
        UsageStatistics.render(root);
        root.querySelector('form button').focus();
      });
    },
  };

  SWBOT.admin.ActivityFilters = ActivityFilters;
  SWBOT.admin.UsageStatistics = UsageStatistics;
})();
