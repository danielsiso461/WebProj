window.SWBOT = window.SWBOT || {};

(function () {
  const { esc } = SWBOT.ui;
  SWBOT.resources = SWBOT.resources || {};

  SWBOT.resources.FAQItem = {
    render(item) {
      return `
        <details class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <summary class="cursor-pointer font-medium">${esc(item.q)}</summary>
          <p class="mt-2 text-sm text-slate-600">${esc(item.a)}</p>
        </details>`;
    },
  };
})();
