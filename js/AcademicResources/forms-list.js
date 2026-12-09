window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.resources = SWBOT.resources || {};

  SWBOT.resources.FormsList = {
    render(root) {
      root.innerHTML = `
        <h2 class="${cls.h2}">טפסים</h2>
        <ul class="divide-y divide-slate-100">
          ${SWBOT.api
            .forms()
            .map((f) => `<li class="py-3"><div class="font-medium">${esc(f.title)}</div><div class="${cls.muted}">${esc(f.desc)}</div></li>`)
            .join('')}
        </ul>`;
    },
  };
})();
