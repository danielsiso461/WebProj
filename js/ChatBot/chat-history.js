window.SWBOT = window.SWBOT || {};

(function () {
  const { esc } = SWBOT.ui;
  SWBOT.chat = SWBOT.chat || {};

  SWBOT.chat.ChatHistory = {
    render(root, messages) {
      root.innerHTML = messages
        .map((m, i) => {
          if (m.role === 'user') {
            return `<div class="ms-auto max-w-[75%] rounded-2xl bg-indigo-600 px-4 py-2 text-white">${esc(m.text)}</div>`;
          }
          return `<div class="max-w-[75%] space-y-1">
              <div class="rounded-2xl bg-slate-100 px-4 py-2 text-slate-800">${esc(m.text)}</div>
              <div id="fb-${i}"></div>
            </div>`;
        })
        .join('');
      messages.forEach((m, i) => {
        if (m.role === 'bot') {
          const slot = root.querySelector(`#fb-${i}`);
          if (slot) SWBOT.chat.AnswerFeedback.render(slot, i, m.feedback);
        }
      });
    },
  };
})();
