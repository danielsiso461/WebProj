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
      const averageLabel = t('admin.averageRating');
      const metrics = statistics.rows(stats).filter(([label]) => label !== averageLabel);
      const averageText = stats.averageRating === null
        ? format(stats.averageRating)
        : t('admin.ratingValue', { rating: format(stats.averageRating) });
      const topics = statistics.topicRows(stats);
      const topicMaximum = Math.max(1, ...topics.map(([, value]) => value));
      function breakdown(key, rows, maximum) {
        if (!rows.length) return '';
        return `<section class="admin-breakdown">
          <h3>${esc(t(key))}</h3>
          <dl>${rows.map(([label, value]) => `
            <div class="admin-breakdown-row">
              <dt>${esc(label)}</dt>
              <dd><bdi>${esc(format(value))}</bdi></dd>
              ${maximum ? `<dd class="admin-bar" aria-hidden="true"><meter min="0" max="${maximum}" value="${value}"></meter></dd>` : ''}
            </div>`).join('')}</dl>
        </section>`;
      }
      root.innerHTML = `
        <div class="admin-statistics-heading">
          <div>
            <h2 id="adm-stats-title" class="${cls.h2}">${esc(t('admin.statistics'))}</h2>
            <p class="${cls.muted}">${esc(t('admin.feedbackScope'))}</p>
          </div>
          <div id="usage-export"></div>
        </div>
        <dl class="admin-metrics">
          ${metrics.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd><bdi>${esc(format(value))}</bdi></dd></div>`).join('')}
        </dl>
        <div class="admin-feedback">
          <div class="admin-ratings">
            <dl class="admin-average">
              <div><dt>${esc(averageLabel)}</dt><dd>${esc(averageText)}</dd></div>
            </dl>
            ${breakdown('admin.ratingDistribution', statistics.ratingRows(stats), Math.max(1, stats.ratingsCount))}
          </div>
          <div>
            ${breakdown('admin.topics', topics, topicMaximum)}
            ${breakdown('admin.responseModes', statistics.modeRows(stats))}
          </div>
        </div>
        ${stats.feedbackComments.length ? `
          <section class="admin-comments">
            <h3>${esc(t('admin.feedbackComments'))}</h3>
            <ul role="list">${stats.feedbackComments.map((record) => `
              <li>
                <p class="${cls.muted}">${esc(commentLabel(record))}</p>
                <p class="admin-comment" dir="auto">${esc(record.comment)}</p>
              </li>`).join('')}</ul>
          </section>` : ''}`;
      SWBOT.admin.ReportsExport.render(root.querySelector('#usage-export'));
    },
  };
})();
