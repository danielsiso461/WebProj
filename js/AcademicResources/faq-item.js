window.SWBOT = window.SWBOT || {};

(function () {
  const { esc } = SWBOT.ui;
  SWBOT.resources = SWBOT.resources || {};

  SWBOT.resources.FAQItem = {
    render(item) {
      return `
        <details class="faq-row">
          <summary><span>${esc(item.q)}</span><span class="faq-mark" aria-hidden="true"></span></summary>
          <p>${esc(item.a)}</p>
        </details>`;
    },
  };
})();
