window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, date, number } = SWBOT.i18n;
  SWBOT.admin = SWBOT.admin || {};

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

  function chart(id, title, rows, description = '') {
    const scale = Math.max(1, ...rows.map(([, value]) => value));
    return `<section class="admin-breakdown ${cls.card}" data-chart="${id}">
      <h3 class="${cls.h2}">${esc(t(title))}</h3>
      ${description ? `<p class="${cls.muted}">${esc(description)}</p>` : ''}
      ${rows.every(([, value]) => !value) ? `<p class="${cls.muted}">${esc(t('admin.activity.emptyChart'))}</p>` : ''}
      <dl>${rows.map(([label, value, detail]) => `
        <div class="admin-breakdown-row">
          <dt>${esc(label)}${detail ? `<div class="${cls.muted}">${esc(detail)}</div>` : ''}</dt>
          <dd><bdi>${esc(number(value))}</bdi></dd>
          <dd class="admin-bar" aria-hidden="true"><meter min="0" max="${scale}" value="${value}"></meter></dd>
        </div>`).join('')}</dl>
    </section>`;
  }

  function coverageRows(department) {
    return (SWBOT.api?.catalogCoverage?.() || []).filter((program) => !department || department === program.department).map((program) => {
      const detail = [
        ['admin.activity.verified', program.verified],
        ['admin.activity.cached', program.cached],
        ['admin.activity.unverified', program.unverified],
        ['admin.activity.unconfirmedAvailability', program.unverifiedAvailability],
      ].filter(([, count]) => Number.isFinite(count)).map(([key, count]) => t(key, { count: number(count) })).join(' · ');
      return [departmentLabel(program.department), program.count, detail];
    });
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
      const session = filters.start || filters.end || filters.department ? [] : [
        [t('admin.coursesSelected'), stats.coursesSelected],
        [t('admin.gradesEntered'), stats.gradesEntered],
        [t('admin.announcementsCount'), stats.announcements],
      ];
      return [
        [t('admin.activity.conversations'), stats.conversations],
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
        .map(([topic, count]) => [t('feedback.topic.' + topic), count]);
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
    charts(stats, filters = {}, { summary = true } = {}) {
      const dates = Object.entries(stats.questionsByDate).sort(([a], [b]) => a.localeCompare(b))
        .map(([day, count]) => [date(day), count]);
      const departments = SWBOT.activity.DEPARTMENTS
        .filter((key) => key !== 'unknown' || stats.questionsByDepartment[key])
        .map((key) => [departmentLabel(key), stats.questionsByDepartment[key] || 0]);
      const average = stats.averageRating === null ? t('admin.noRatings')
        : t('admin.ratingValue', { rating: number(stats.averageRating, { maximumFractionDigits: 2 }) });
      const totalReactions = stats.helpful + stats.unhelpful;
      const reactions = [[t('admin.helpful'), stats.helpful], [t('admin.unhelpful'), stats.unhelpful]];
      const positiveShare = totalReactions
        ? t('admin.activity.positiveShare', { share: number(stats.helpful / totalReactions, { style: 'percent' }) })
        : '';
      return `${summary ? `<dl class="admin-metrics">
        ${[
          [t('admin.activity.questions'), number(stats.chatMessages)],
          [t('admin.activity.conversations'), number(stats.conversations)],
          [t('admin.ratingsCount'), number(stats.ratingsCount)],
          [t('admin.averageRating'), average],
        ].map(([label, value]) => `<div><dt>${esc(label)}</dt><dd><bdi>${esc(value)}</bdi></dd></div>`).join('')}
      </dl>` : ''}
      <div class="grid gap-4 lg:grid-cols-2">
        ${chart('questions', 'admin.activity.questionsByDate', dates)}
        ${chart('topics', 'admin.topics', UsageStatistics.topicRows(stats))}
        ${chart('ratings', 'admin.ratingDistribution', UsageStatistics.ratingRows(stats))}
        ${chart('reactions', 'admin.activity.reactions', reactions, positiveShare)}
        ${chart('departments', 'admin.activity.questionsByDepartment', departments)}
        ${chart('modes', 'admin.responseModes', UsageStatistics.modeRows(stats))}
      </div>
      ${chart('coverage', 'admin.activity.coverage', coverageRows(filters.department), t('admin.activity.coverageNote'))}`;
    },
    render(root) {
      if (!ADMIN()) { root.innerHTML = ''; return; }
      root.innerHTML = `<div class="space-y-4">
        <p class="${cls.muted}">${esc(t('admin.activity.scope'))}</p>
        <form id="analytics-filters" class="${cls.card} space-y-3">
          <div class="grid gap-3 md:grid-cols-3">${ActivityFilters.fields(currentFilters)}</div>
          ${ActivityFilters.buttons()}
        </form>
        <div id="analytics-charts" class="space-y-4"></div>
      </div>`;
      activeCharts = root.querySelector('#analytics-charts');
      const update = () => { activeCharts.innerHTML = UsageStatistics.charts(UsageStatistics.stats(currentFilters), currentFilters); };
      update();
      ActivityFilters.bind(root.querySelector('form'), (filters) => {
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
