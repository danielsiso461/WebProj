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
        root.innerHTML = `<p class="academic-empty">${esc(t('grades.empty'))}</p>`;
        return;
      }
      root.innerHTML = `
        <table class="academic-grade-table">
          <thead>
            <tr>
              <th scope="col">${esc(t('courses.name'))}</th>
              <th scope="col">${esc(t('academic.creditsLabel'))}</th>
              <th scope="col">${esc(t('grades.grade'))}</th>
              <th scope="col"><span class="sr-only">${esc(t('academic.remove'))}</span></th>
            </tr>
          </thead>
          <tbody>
          ${list.map(([code, entry]) => {
            const course = SWBOT.api.course(code);
            const name = course ? courseName(course) : code;
            const value = entry.grade ?? '';
            const credits = rules.creditsFor(course, entry);
            const creditsText = rules.validCredits(credits)
              ? number(credits)
              : t('courses.unknown');
            return `
              <tr>
                <th scope="row"><bdi>${esc(name)}</bdi><small><bdi dir="ltr">${esc(code)}</bdi></small></th>
                <td><bdi>${esc(creditsText)}</bdi></td>
                <td>
                  <input type="number" dir="ltr" min="0" max="100" step="any" data-grade="${esc(code)}" value="${esc(value)}"
                    aria-label="${esc(t('grades.label', { course: name }))}" class="${cls.input}" />
                </td>
                <td><button type="button" data-remove-grade="${esc(code)}" aria-label="${esc(t('grades.removeCourse', { course: name }))}" class="academic-remove">${esc(t('academic.remove'))}</button></td>
              </tr>`;
          }).join('')}
          </tbody>
        </table>
        <button type="button" data-clear-grades class="${cls.btnGhost} academic-clear">${esc(t('grades.clear'))}</button>`;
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
