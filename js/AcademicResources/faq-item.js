window.SWBOT = window.SWBOT || {};

(function () {
  const { esc } = SWBOT.ui;
  SWBOT.resources = SWBOT.resources || {};

  SWBOT.resources.FAQItem = {
    render(item) {
      return `
        <details class="faq-row">
          <summary><bdi>${esc(item.q)}</bdi><span class="faq-mark" aria-hidden="true"></span></summary>
          <p class="whitespace-pre-wrap" dir="auto">${esc(item.a)}</p>
          <p class="text-xs text-slate-500">${esc(SWBOT.i18n.t(item.sample ? 'resources.sampleEntry' : 'resources.adminEntry'))}</p>
        </details>`;
    },
  };
})();
