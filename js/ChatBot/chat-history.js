window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.chat = SWBOT.chat || {};

  function messageText(message) {
    const reply = message.role === 'bot' ? message.reply : null;
    if (!reply) return message.text ?? '';

    const { key, params, courseCode, average } = reply;
    const values = { ...params };
    if (courseCode) {
      const course = SWBOT.api.course(courseCode);
      values.course = course ? SWBOT.i18n.courseName(course) : courseCode;
    }
    if (average !== undefined) values.average = SWBOT.i18n.number(average);
    return SWBOT.i18n.t(key, values);
  }

  function sourceLinks(sources) {
    const links = sources.filter(({ sourceUrl }) => /^https:\/\/(?:w3\.braude\.ac\.il|braude\.ac\.il|info\.braude\.ac\.il)\//.test(sourceUrl));
    return links.map(({ code, sourceUrl }) => (
      `<a class="underline" href="${esc(sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(code)}</a>`
    )).join(' ');
  }

  SWBOT.chat.ChatHistory = {
    render(root, messages) {
      root.innerHTML = messages
        .map((message, index) => {
          const text = esc(messageText(message));
          if (message.role === 'user') {
            return `<div class="ms-auto max-w-[75%] whitespace-pre-wrap break-words rounded-2xl bg-indigo-600 px-4 py-2 text-white"><span dir="auto">${text}</span></div>`;
          }
          const sample = message.reply?.sample
            ? `<p class="text-xs text-slate-500">${esc(SWBOT.i18n.t('chat.sampleAnswer'))}</p>`
            : '';
          const t = SWBOT.i18n.t;
          const localMode = message.reply?.mode === 'local' ? 'chat.localMode' : 'chat.ruleMode';
          const primary = message.ai && message.reply?.key === 'chat.answer.help' ? '' : `
              <p class="${cls.muted}">${esc(t(localMode))}</p>
              <div class="whitespace-pre-wrap break-words rounded-2xl bg-slate-100 px-4 py-2 text-slate-800" dir="auto">${text}</div>`;
          const ai = message.ai ? `
              <p class="${cls.muted}">${esc(t('chat.aiMode'))}</p>
              <div class="whitespace-pre-wrap break-words rounded-2xl bg-slate-100 px-4 py-2 text-slate-800" dir="auto">${esc(message.ai.answer)}</div>
              <p class="${cls.muted}">${esc(t('chat.aiSources'))} ${sourceLinks(message.ai.sources)}</p>` : '';
          const status = message.pending ? 'chat.aiPending' : message.aiUnavailable ? 'chat.aiUnavailable' : '';
          return `<div class="max-w-[90%] space-y-1">
              ${primary}
              ${sample}
              ${message.reply?.recommendations?.length ? `<div id="recommendations-${index}"></div>` : ''}
              ${ai}
              ${status ? `<p class="${cls.muted}" role="status">${esc(t(status))}</p>` : ''}
              <div id="fb-${index}"></div>
            </div>`;
        })
        .join('');
      messages.forEach((message, index) => {
        if (message.role === 'bot') {
          const slot = root.querySelector(`#fb-${index}`);
          if (slot && !message.pending) SWBOT.chat.AnswerFeedback.render(slot, index, message.feedback);
          const recommendations = root.querySelector(`#recommendations-${index}`);
          if (recommendations) {
            SWBOT.chat.RecommendationCards.render(recommendations, message.reply.recommendations, message.reply.recommendationNotes);
          }
        }
      });
    },
  };
})();
