window.SWBOT = window.SWBOT || {};

(function () {
  const { esc } = SWBOT.ui;
  SWBOT.chat = SWBOT.chat || {};

  function messageText(message) {
    const reply = message.role === 'bot' ? message.reply : null;
    if (!reply) return message.text ?? '';
    if (reply.faqAnswer) return SWBOT.api.resourceText(reply.faqAnswer);

    const { key, params, courseCode, average } = reply;
    const values = { ...params };
    if (/^\d{4}-\d{4}$/.test(values.year)) {
      // Keep the catalog's year range in left-to-right order inside a translated sentence.
      values.year = `\u2066${values.year}\u2069`;
    }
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
      `<a href="${esc(sourceUrl)}" target="_blank" rel="noopener noreferrer"><bdi>${esc(code)}</bdi></a>`
    )).join(' ');
  }

  function paragraphs(text) {
    return text.split(/\r?\n(?:[ \t]*\r?\n)+/).map((part) => (
      `<p class="chat-message-body" dir="auto">${esc(part)}</p>`
    )).join('');
  }

  SWBOT.chat.ChatHistory = {
    render(root, messages) {
      root.innerHTML = messages
        .map((message, index) => {
          const text = messageText(message);
          const t = SWBOT.i18n.t;
          if (message.role === 'user') {
            return `<div class="chat-turn chat-turn--user">
              <p class="chat-turn-label">${esc(t('chat.you'))}</p>
              <p class="chat-message-body" dir="auto">${esc(text)}</p>
            </div>`;
          }
          const sample = message.reply?.sample
            ? `<p class="chat-message-note">${esc(t('chat.sampleAnswer'))}</p>`
            : '';
          const localMode = message.reply?.mode === 'local' ? 'chat.localMode' : 'chat.ruleMode';
          const primary = message.ai && message.reply?.key === 'chat.answer.help' ? '' : `
              <p class="chat-turn-label">${esc(t(localMode))}</p>
              ${paragraphs(text)}`;
          const ai = message.ai ? `<div class="chat-ai-answer">
              <p class="chat-turn-label">${esc(t(message.ai.provider === 'gemini' ? 'chat.aiMode' : 'chat.aiAdapterMode'))}</p>
              ${paragraphs(message.ai.answer)}
              <p class="chat-citations">${esc(t('chat.aiSources'))} ${sourceLinks(message.ai.sources)}</p>
            </div>` : '';
          const status = message.pending ? 'chat.aiPending' : message.aiUnavailable ? 'chat.aiUnavailable' : '';
          return `<div class="chat-turn chat-turn--assistant">
              ${primary}
              ${message.aiInterpreted ? `<p class="chat-message-note">${esc(t('chat.aiInterpreted'))}</p>` : ''}
              ${sample}
              ${message.reply?.faqAnswer ? `<p class="chat-message-note">${esc(t('resources.adminAnswer'))}</p>` : ''}
              ${message.reply?.recommendations?.length ? `<div id="recommendations-${index}" class="chat-recommendations"></div>` : ''}
              ${ai}
              ${status ? `<p class="chat-response-status" role="status">${esc(t(status))}</p>` : ''}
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
