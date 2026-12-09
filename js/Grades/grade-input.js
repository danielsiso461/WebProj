window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc, toastMessage } = SWBOT.ui;
  const { t, courseName, number } = SWBOT.i18n;
  SWBOT.grades = SWBOT.grades || {};

  SWBOT.grades.GradeInput = {
    render(root) {
      const state = SWBOT.cache.get();
      const courses = Object.keys(state.picks).map((code) => SWBOT.api.course(code)).filter(Boolean);
      if (!courses.length) {
        root.innerHTML = `<p class="${cls.muted}">${esc(t('grades.empty'))}</p>`;
        return;
      }
      root.innerHTML = `
        <ul class="divide-y divide-slate-100">
          ${courses.map((course) => {
            const code = course.code;
            const name = courseName(course);
            const value = typeof state.grades[code] === 'number' ? state.grades[code] : '';
            const credits = t('academic.credits', { credits: number(course.credits) });
            return `
              <li class="flex items-center justify-between gap-3 py-2">
                <span class="min-w-0 text-sm"><bdi>${esc(name)}</bdi> <span class="text-xs text-slate-500">(${esc(credits)})</span></span>
                <input type="number" dir="ltr" min="0" max="100" step="any" data-grade="${esc(code)}" value="${esc(value)}" aria-label="${esc(t('grades.label', { course: name }))}"
                  class="w-24 shrink-0 rounded-lg border border-slate-300 px-2 py-1 text-sm" />
              </li>`;
          }).join('')}
        </ul>`;
      root.querySelectorAll('[data-grade]').forEach((input) => {
        input.onchange = () => {
          const code = input.dataset.grade;
          if (input.validity.badInput) {
            input.value = SWBOT.cache.get().grades[code] ?? '';
            toastMessage('grades.invalid');
            return;
          }
          const grade = input.valueAsNumber;
          SWBOT.cache.update((st) => {
            if (Number.isNaN(grade)) delete st.grades[code];
            else st.grades[code] = Math.min(100, Math.max(0, grade));
          });
          if (grade < 0 || grade > 100) toastMessage('grades.invalid');
        };
      });
    },
  };
})();
