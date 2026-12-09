window.SWBOT = window.SWBOT || {};

(function () {
  const { esc } = SWBOT.ui;
  const { cls } = SWBOT.ui;
  SWBOT.grades = SWBOT.grades || {};

  SWBOT.grades.GradeInput = {
    render(root) {
      const s = SWBOT.cache.get();
      const codes = Object.keys(s.picks);
      if (!codes.length) {
        root.innerHTML = `<p class="${cls.muted}">בחר קורסים במערכת כדי להזין ציונים</p>`;
        return;
      }
      root.innerHTML = `
        <ul class="divide-y divide-slate-100">
          ${codes
            .map((code) => {
              const c = SWBOT.api.course(code);
              const value = typeof s.grades[code] === 'number' ? s.grades[code] : '';
              return `
                <li class="flex items-center justify-between gap-3 py-2">
                  <span class="text-sm">${esc(c.name)} <span class="text-xs text-slate-500">(${c.credits} נק״ז)</span></span>
                  <input type="number" min="0" max="100" step="1" data-grade="${esc(code)}" value="${value}" aria-label="ציון ל${esc(c.name)}"
                    class="w-24 rounded-lg border border-slate-300 px-2 py-1 text-sm" />
                </li>`;
            })
            .join('')}
        </ul>`;
      root.querySelectorAll('[data-grade]').forEach((input) => {
        input.onchange = () => {
          const code = input.dataset.grade;
          const v = parseFloat(input.value);
          SWBOT.cache.update((st) => {
            if (Number.isNaN(v)) delete st.grades[code];
            else st.grades[code] = Math.min(100, Math.max(0, v));
          });
        };
      });
    },
  };
})();
