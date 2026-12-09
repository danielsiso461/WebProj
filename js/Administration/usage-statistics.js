window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.admin = SWBOT.admin || {};

  function commentLabel({ kind, topic, rating, reaction }) {
    const { t } = SWBOT.i18n;
    const labels = [t(kind === 'topic' ? 'admin.topicComment' : 'admin.answerComment'), t(`feedback.topic.${topic}`)];
    if (kind === 'topic') labels.push(t('admin.ratingValue', { rating }));
    if (reaction === 'up' || reaction === 'down') labels.push(t(reaction === 'up' ? 'chat.helpful' : 'chat.notHelpful'));
    return labels.join(' · ');
  }

  SWBOT.admin.UsageStatistics = {
    stats() {
      return {
        ...SWBOT.cache.usageStats(),
        announcements: SWBOT.announcements.AnnouncementList.all().length,
      };
    },
    rows(stats = SWBOT.admin.UsageStatistics.stats()) {
      const { t } = SWBOT.i18n;
      return [
        [t('admin.coursesSelected'), stats.coursesSelected],
        [t('admin.gradesEntered'), stats.gradesEntered],
        [t('admin.chatMessages'), stats.chatMessages],
        [t('admin.helpful'), stats.helpful],
        [t('admin.unhelpful'), stats.unhelpful],
        [t('admin.unanswered'), stats.unanswered],
        [t('admin.ratingsCount'), stats.ratingsCount],
        [t('admin.averageRating'), stats.averageRating],
        [t('admin.announcementsCount'), stats.announcements],
      ];
    },
    ratingRows(stats) {
      const { t, number } = SWBOT.i18n;
      return stats.ratingDistribution.map((count, index) => [t('admin.ratingBucket', { rating: number(index + 1) }), count]);
    },
    topicRows(stats) {
      return Object.entries(stats.topics).sort((a, b) => b[1] - a[1])
        .map(([topic, count]) => [SWBOT.i18n.t(`feedback.topic.${topic}`), count]);
    },
    modeRows(stats) {
      const { t } = SWBOT.i18n;
      return [
        ...Object.entries(stats.modes).map(([mode, count]) => [t(`admin.mode.${mode}`), count]),
        [t('admin.aiFallbacks'), stats.aiFallbacks],
      ];
    },
    reportRows() {
      const statistics = SWBOT.admin.UsageStatistics;
      const stats = statistics.stats();
      const { t } = SWBOT.i18n;
      return [
        ...statistics.rows(stats),
        ...statistics.ratingRows(stats),
        ...statistics.topicRows(stats),
        ...statistics.modeRows(stats),
        ...stats.feedbackComments.map((record) => [`${t('admin.feedbackComments')} · ${commentLabel(record)}`, record.comment]),
      ].map(([label, value]) => [label, value ?? t('admin.noRatings')]);
    },
    render(root) {
      const { t, number } = SWBOT.i18n;
      const statistics = SWBOT.admin.UsageStatistics;
      const stats = statistics.stats();
      const format = (value) => value === null ? t('admin.noRatings') : number(value, { maximumFractionDigits: 2 });
      function breakdown(key, rows) {
        if (!rows.length) return '';
        return `<h3 class="mt-4 font-semibold">${esc(t(key))}</h3>
          <dl class="space-y-1 text-sm">${rows.map(([label, value]) => `
            <div class="flex justify-between gap-2"><dt>${esc(label)}</dt><dd>${esc(format(value))}</dd></div>`).join('')}</dl>`;
      }
      root.innerHTML = `
        <h2 class="${cls.h2}">${esc(t('admin.statistics'))}</h2>
        <p class="mb-3 ${cls.muted}">${esc(t('admin.feedbackScope'))}</p>
        <dl class="grid grid-cols-2 gap-3">
          ${statistics.rows(stats).map(([label, value]) => `<div class="rounded-lg bg-slate-50 p-3"><dt class="${cls.muted}">${esc(label)}</dt><dd class="text-2xl font-bold">${esc(format(value))}</dd></div>`).join('')}
        </dl>
        ${breakdown('admin.ratingDistribution', statistics.ratingRows(stats))}
        ${breakdown('admin.topics', statistics.topicRows(stats))}
        ${breakdown('admin.responseModes', statistics.modeRows(stats))}
        ${stats.feedbackComments.length ? `
          <h3 class="mt-4 font-semibold">${esc(t('admin.feedbackComments'))}</h3>
          <ul class="space-y-2">${stats.feedbackComments.map((record) => `
            <li class="rounded-lg bg-slate-50 p-3">
              <p class="${cls.muted}">${esc(commentLabel(record))}</p>
              <p class="whitespace-pre-wrap break-words" dir="auto">${esc(record.comment)}</p>
            </li>`).join('')}</ul>` : ''}
        <div id="usage-export" class="mt-4"></div>`;
      SWBOT.admin.ReportsExport.render(root.querySelector('#usage-export'));
    },
  };
})();
