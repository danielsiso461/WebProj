window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t } = SWBOT.i18n;
  SWBOT.chat = SWBOT.chat || {};

  SWBOT.chat.AnswerFeedback = {
    render(root, index) {
      const message = SWBOT.cache.get().chat[index];
      if (message.pending) return;
      if (SWBOT.cache.answerReaction(message)) {
        const comment = SWBOT.cache.answerFeedbackComment(message);
        root.innerHTML = `<p class="text-xs text-slate-500">${esc(t('chat.feedbackThanks'))}</p>
          ${comment ? `<p class="text-xs text-slate-500 whitespace-pre-wrap break-words" dir="auto">${esc(comment)}</p>` : ''}`;
        return;
      }
      root.innerHTML = `
        <details class="mb-2 text-xs text-slate-500">
          <summary>${esc(t('feedback.commentOptional'))}</summary>
          <textarea id="answer-comment-${index}" class="${cls.input}" rows="2" maxlength="500" dir="auto"
            aria-label="${esc(t('feedback.commentOptional'))}" placeholder="${esc(t('feedback.commentHint'))}"></textarea>
        </details>
        <div class="flex gap-2 text-xs">
          <button data-fb="up" type="button" class="${cls.btnGhost}" aria-label="${esc(t('chat.helpful'))}">👍</button>
          <button data-fb="down" type="button" class="${cls.btnGhost}" aria-label="${esc(t('chat.notHelpful'))}">👎</button>
        </div>`;
      root.querySelectorAll('[data-fb]').forEach((button) => {
        button.onclick = () => {
          SWBOT.cache.recordAnswerFeedback(index, button.dataset.fb, root.querySelector('textarea').value);
        };
      });
    },
  };
})();
