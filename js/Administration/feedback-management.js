window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, date, number } = SWBOT.i18n;
  const fields = SWBOT.admin.ActivityFilters;
  const kindLabel = (value) => t(value === 'topic' ? 'admin.topicComment' : 'admin.answerComment');
  const reactionLabel = (value) => t(value === 'up' ? 'chat.helpful' : 'chat.notHelpful');
  let currentFilters = {};
  let activeResults;

  function results(root) {
    const records = SWBOT.cache.feedbackRecords(currentFilters);
    const description = t('admin.activity.resultCount', { count: number(records.length) });
    if (!records.length) {
      root.innerHTML = `<p role="status" class="${cls.muted}">${esc(t('admin.activity.emptyFeedback'))}</p>`;
      return;
    }
    root.innerHTML = `
      <p role="status" class="${cls.muted}">${esc(description)}</p>
      <ul class="mt-3 space-y-3">
        ${records.map((record) => `
          <li class="${cls.card}${record.reaction === 'down' || record.rating !== null && record.rating <= 2 ? ' admin-feedback-attention' : ''}">
            <h3 class="font-semibold">${esc(t('feedback.topic.' + record.topic))}</h3>
            <dl class="my-2 grid grid-cols-2 gap-3 text-sm md:grid-cols-3">
              ${[
                ['admin.activity.kind', kindLabel(record.kind)],
                ['admin.activity.department', fields.departmentLabel(record.department)],
                ['admin.activity.date', date(record.createdAt)],
                record.kind === 'answer'
                  ? ['admin.activity.reaction', reactionLabel(record.reaction)]
                  : ['admin.activity.rating', t('admin.ratingValue', { rating: number(record.rating) })],
                ['admin.activity.mode', (record.responseModes.length ? record.responseModes : ['unknown']).map(fields.modeLabel).join(' · ')],
              ].map(([key, value]) => `<div><dt class="${cls.muted}">${esc(t(key))}</dt><dd>${esc(value)}</dd></div>`).join('')}
            </dl>
            ${record.comment ? `<p class="admin-comment">
              <span class="${cls.muted}">${esc(t('admin.activity.comments'))}</span>
              <span class="block whitespace-pre-wrap" dir="auto">${esc(record.comment)}</span>
            </p>` : ''}
          </li>`).join('')}
      </ul>`;
  }

  SWBOT.bus.on('auth:changed', () => { currentFilters = {}; activeResults = null; });
  SWBOT.bus.on('activity:changed', () => {
    if (activeResults?.isConnected && SWBOT.user.Auth.currentUser()?.role === 'admin') results(activeResults);
  });

  SWBOT.admin.FeedbackManagement = {
    filters: () => ({ ...currentFilters }),
    render(root) {
      if (SWBOT.user.Auth.currentUser()?.role !== 'admin') { root.innerHTML = ''; return; }
      const additional = [
        ['admin.activity.kind', 'kind', ['answer', 'topic'], kindLabel],
        ['admin.activity.rating', 'rating', [1, 2, 3, 4, 5], number],
        ['admin.activity.reaction', 'reaction', ['up', 'down'], reactionLabel],
        ['admin.activity.topic', 'topic', SWBOT.activity.TOPICS, (key) => t('feedback.topic.' + key)],
        ['admin.activity.mode', 'mode', [...SWBOT.activity.MODES, 'unknown'], fields.modeLabel],
      ].map(([label, name, choices, getLabel]) => (
        fields.selectField(label, name, choices.map((choice) => [choice, getLabel(choice)]), currentFilters)
      )).join('');
      root.innerHTML = `<div class="space-y-4">
        <p class="${cls.muted}">${esc(t('admin.activity.scope'))}</p>
        <form id="feedback-filters" class="${cls.card} space-y-3">
          <div class="grid gap-3 md:grid-cols-3">${fields.fields(currentFilters)}${additional}</div>
          ${fields.buttons()}
        </form>
        <div id="feedback-records"></div>
      </div>`;
      activeResults = root.querySelector('#feedback-records');
      results(activeResults);
      fields.bind(root.querySelector('form'), (filters) => {
        currentFilters = filters;
        results(activeResults);
      }, () => {
        currentFilters = {};
        SWBOT.admin.FeedbackManagement.render(root);
        root.querySelector('form button').focus();
      });
    },
  };
})();
