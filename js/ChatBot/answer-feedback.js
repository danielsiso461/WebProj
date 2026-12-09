window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t } = SWBOT.i18n;
  SWBOT.chat = SWBOT.chat || {};

  SWBOT.chat.AnswerFeedback = {
    render(root, index, current) {
      if (current) {
        root.innerHTML = `<p class="text-xs text-slate-500">${esc(t('chat.feedbackThanks'))}</p>`;
        return;
      }
      root.innerHTML = `
        <div class="flex gap-2 text-xs">
          <button data-fb="up" type="button" class="${cls.btnGhost}" aria-label="${esc(t('chat.helpful'))}">👍</button>
          <button data-fb="down" type="button" class="${cls.btnGhost}" aria-label="${esc(t('chat.notHelpful'))}">👎</button>
        </div>`;
      root.querySelectorAll('[data-fb]').forEach((button) => {
        button.onclick = () => {
          SWBOT.cache.update((state) => {
            const message = state.chat[index];
            if (message?.role === 'bot') message.feedback = button.dataset.fb;
          });
        };
      });
    },
  };
})();
