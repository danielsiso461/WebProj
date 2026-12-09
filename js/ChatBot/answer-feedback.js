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
        root.innerHTML = `<div class="chat-answer-feedback">
          <p role="status">${esc(t('chat.feedbackThanks'))}</p>
          ${comment ? `<p class="chat-feedback-comment" dir="auto">${esc(comment)}</p>` : ''}
        </div>`;
        return;
      }
      const helpful = esc(t('chat.helpful'));
      const notHelpful = esc(t('chat.notHelpful'));
      root.innerHTML = `
        <div class="chat-answer-feedback chat-answer-tools">
          <details>
            <summary>${esc(t('feedback.commentOptional'))}</summary>
            <textarea id="answer-comment-${index}" class="${cls.input}" rows="2" maxlength="500" dir="auto"
              aria-label="${esc(t('feedback.commentOptional'))}" placeholder="${esc(t('feedback.commentHint'))}"></textarea>
          </details>
          <div class="chat-feedback-actions">
            <button data-fb="up" type="button" class="${cls.btnGhost}" aria-label="${helpful}">${helpful}</button>
            <button data-fb="down" type="button" class="${cls.btnGhost}" aria-label="${notHelpful}">${notHelpful}</button>
          </div>
        </div>`;
      root.querySelectorAll('[data-fb]').forEach((button) => {
        button.onclick = () => {
          SWBOT.cache.recordAnswerFeedback(index, button.dataset.fb, root.querySelector('textarea').value);
        };
      });
    },
  };
})();
