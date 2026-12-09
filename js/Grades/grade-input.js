window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc, toastMessage } = SWBOT.ui;
  const { t, courseName, number } = SWBOT.i18n;
  SWBOT.grades = SWBOT.grades || {};

  SWBOT.grades.GradeInput = {
    render(root) {
      const list = Object.entries(SWBOT.cache.get().gradeCourses);
      const rules = SWBOT.grades.rules;
      if (!list.length) {
        root.innerHTML = `<p class="${cls.muted}">${esc(t('grades.empty'))}</p>`;
        return;
      }
      root.innerHTML = `
        <ul class="divide-y divide-slate-100">
          ${list.map(([code, entry]) => {
            const course = SWBOT.api.course(code);
            const name = course ? courseName(course) : code;
            const value = entry.grade ?? '';
            const credits = rules.creditsFor(course, entry);
            const creditsText = rules.validCredits(credits)
              ? t('academic.credits', { credits: number(credits) })
              : t('grades.unknownCredits');
            return `
              <li class="flex flex-wrap items-center justify-between gap-3 py-2">
                <span class="min-w-0 text-sm"><bdi>${esc(name)}</bdi> <span class="text-xs text-slate-500">(${esc(creditsText)})</span></span>
                <input type="number" dir="ltr" min="0" max="100" step="any" data-grade="${esc(code)}" value="${esc(value)}" aria-label="${esc(t('grades.label', { course: name }))}"
                  class="w-24 shrink-0 rounded-lg border border-slate-300 px-2 py-1 text-sm" />
                <button type="button" data-remove-grade="${esc(code)}" aria-label="${esc(t('grades.removeCourse', { course: name }))}" class="text-xs text-rose-700 hover:underline">${esc(t('academic.remove'))}</button>
              </li>`;
          }).join('')}
        </ul>
        <button type="button" data-clear-grades class="${cls.btnGhost} mt-3">${esc(t('grades.clear'))}</button>`;
      root.querySelectorAll('[data-grade]').forEach((input) => {
        input.onchange = () => {
          const code = input.dataset.grade;
          const grade = input.value === '' ? null : input.valueAsNumber;
          if (input.validity.badInput || !rules.setGrade(code, grade)) {
            input.value = SWBOT.cache.get().gradeCourses[code]?.grade ?? '';
            toastMessage('grades.invalid');
          }
        };
      });
      root.querySelectorAll('[data-remove-grade]').forEach((button) => {
        button.onclick = () => rules.setPick(button.dataset.removeGrade, false);
      });
      root.querySelector('[data-clear-grades]').onclick = () => rules.clear();
    },
  };
})();
