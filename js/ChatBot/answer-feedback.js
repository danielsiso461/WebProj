window.SWBOT = window.SWBOT || {};

(function () {
  const { cls } = SWBOT.ui;
  SWBOT.chat = SWBOT.chat || {};

  SWBOT.chat.AnswerFeedback = {
    render(root, index, current) {
      if (current) {
        root.innerHTML = `<p class="text-xs text-slate-500">תודה על המשוב</p>`;
        return;
      }
      root.innerHTML = `
        <div class="flex gap-2 text-xs">
          <button data-fb="up" class="${cls.btnGhost}" aria-label="התשובה עזרה">👍</button>
          <button data-fb="down" class="${cls.btnGhost}" aria-label="התשובה לא עזרה">👎</button>
        </div>`;
      root.querySelectorAll('[data-fb]').forEach((b) => {
        b.onclick = () =>
          SWBOT.cache.update((s) => {
            if (s.chat[index]) s.chat[index].feedback = b.dataset.fb;
          });
      });
    },
  };
})();
