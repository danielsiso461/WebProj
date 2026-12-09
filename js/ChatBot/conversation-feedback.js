window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, number } = SWBOT.i18n;
  let draft = null;

  SWBOT.bus.on('auth:changed', () => { draft = null; });

  function render(root) {
    const topic = SWBOT.cache.activeFeedbackTopic();
    if (!topic) {
      draft = null;
      root.innerHTML = '';
      return;
    }
    if (draft && (draft.topic.conversation !== topic.conversation || draft.topic.start !== topic.start)) draft = null;

    if (!draft) {
      root.innerHTML = `<button type="button" class="${cls.btnGhost}">${esc(t('feedback.finishTopic'))}</button>`;
      root.querySelector('button').onclick = () => {
        draft = { topic, rating: '', comment: '' };
        render(root);
        root.querySelector('select').focus();
      };
      return;
    }

    root.innerHTML = `
      <form class="space-y-2" aria-describedby="topic-feedback-optional">
        <p id="topic-feedback-optional" class="${cls.muted}">${esc(t('feedback.optional'))}</p>
        <label class="block text-sm" for="topic-feedback-rating">${esc(t('feedback.rating'))}</label>
        <select id="topic-feedback-rating" class="${cls.input}" required>
          <option value="">${esc(t('feedback.choose'))}</option>
          ${[1, 2, 3, 4, 5].map((rating) => `<option value="${rating}">${esc(number(rating))}</option>`).join('')}
        </select>
        <label class="block text-sm" for="topic-feedback-comment">${esc(t('feedback.commentOptional'))}</label>
        <textarea id="topic-feedback-comment" class="${cls.input}" rows="2" maxlength="500" dir="auto"
          placeholder="${esc(t('feedback.commentHint'))}"></textarea>
        <div class="flex flex-wrap gap-2">
          <button class="${cls.btn}" type="submit">${esc(t('feedback.submit'))}</button>
          <button class="${cls.btnGhost}" data-skip type="button">${esc(t('feedback.skip'))}</button>
        </div>
      </form>`;

    const form = root.querySelector('form');
    const rating = root.querySelector('select');
    const comment = root.querySelector('textarea');
    rating.value = draft.rating;
    comment.value = draft.comment;
    rating.onchange = () => { draft.rating = rating.value; };
    comment.oninput = () => { draft.comment = comment.value; };
    form.onsubmit = (event) => {
      event.preventDefault();
      if (SWBOT.cache.closeFeedbackTopic(draft.topic, Number(rating.value), comment.value)) {
        SWBOT.ui.toastMessage('feedback.thanks');
      }
    };
    root.querySelector('[data-skip]').onclick = () => {
      if (SWBOT.cache.closeFeedbackTopic(draft.topic)) SWBOT.ui.toastMessage('feedback.closed');
    };
  }

  SWBOT.chat = SWBOT.chat || {};
  SWBOT.chat.ConversationFeedback = { render };
})();
