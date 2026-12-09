window.SWBOT = window.SWBOT || {};

(function () {
  const { esc } = SWBOT.ui;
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
          return `<div class="max-w-[75%] space-y-1">
              <div class="whitespace-pre-wrap break-words rounded-2xl bg-slate-100 px-4 py-2 text-slate-800" dir="auto">${text}</div>
              ${sample}
              <div id="fb-${index}"></div>
            </div>`;
        })
        .join('');
      messages.forEach((message, index) => {
        if (message.role === 'bot') {
          const slot = root.querySelector(`#fb-${index}`);
          if (slot) SWBOT.chat.AnswerFeedback.render(slot, index, message.feedback);
        }
      });
    },
  };
})();
