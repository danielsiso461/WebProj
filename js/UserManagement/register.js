window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const t = (...args) => SWBOT.i18n.t(...args);
  SWBOT.user = SWBOT.user || {};

  function yearOptions(values, selected = '') {
    return selectionOptions('auth.selectYear', 'auth.yearValue', values, selected);
  }

  function semesterOptions(values, selected = '') {
    return selectionOptions('auth.selectSemester', 'auth.semesterValue', values, selected);
  }

  function selectionOptions(placeholder, label, values, selected) {
    const choices = values.map((value) =>
      `<option value="${value}"${String(value) === String(selected) ? ' selected' : ''}>${t(label, { number: SWBOT.i18n.number(value) })}</option>`);
    return `<option value="">${t(placeholder)}</option>${choices.join('')}`;
  }

  // Registration and profile editing use the same program option labels.
  SWBOT.user.StudyFields = { yearOptions, semesterOptions };

  SWBOT.user.Register = {
    render(root) {
      const auth = SWBOT.user.Auth;
      const { years, semesters } = auth.studyOptions();

      root.innerHTML = `
        <h1 class="${cls.h1}">${t('auth.registerTitle')}</h1>
        <form id="register-form" class="${cls.card} max-w-2xl space-y-4" novalidate>
          <div class="grid gap-4 sm:grid-cols-2">
            <label class="block text-sm font-medium">${t('auth.name')}
              <input name="name" type="text" autocomplete="name" dir="auto" required class="${cls.input}" />
            </label>
            <label class="block text-sm font-medium">${t('auth.username')}
              <input name="username" type="text" autocomplete="username" dir="auto" required class="${cls.input}" />
            </label>
            <label class="block text-sm font-medium">${t('auth.studentId')}
              <input name="studentId" inputmode="numeric" dir="ltr" required class="${cls.input}" />
            </label>
            <label class="block text-sm font-medium">${t('auth.department')}
              <select name="department" data-refresh-options required class="${cls.input}">
                <option value="">${t('auth.selectDepartment')}</option>
                ${auth.departments.map((department) => `<option value="${esc(department)}">${t('department.' + department)}</option>`).join('')}
              </select>
            </label>
            <label class="block text-sm font-medium">${t('auth.year')}
              <select name="year" required class="${cls.input}">${yearOptions(years)}</select>
            </label>
            <label class="block text-sm font-medium">${t('auth.semester')}
              <select name="semester" required class="${cls.input}">${semesterOptions(semesters)}</select>
            </label>
            <label class="block text-sm font-medium">${t('auth.password')}
              <input name="password" type="password" autocomplete="new-password" dir="ltr" required minlength="6" class="${cls.input}" />
            </label>
            <label class="block text-sm font-medium">${t('auth.confirmPassword')}
              <input name="confirmPassword" type="password" autocomplete="new-password" dir="ltr" required minlength="6" class="${cls.input}" />
            </label>
          </div>
          <p id="register-error" role="alert" data-draft-message class="text-sm text-rose-700"></p>
          <div class="flex flex-wrap items-center gap-3">
            <button class="${cls.btn}" type="submit">${t('auth.register')}</button>
            <a href="#/login" class="font-medium text-indigo-700 underline">${t('auth.backToLogin')}</a>
          </div>
        </form>
        <p class="mt-6 text-xs text-slate-500">${t('auth.temporaryNotice')}</p>`;

      const form = root.querySelector('#register-form');
      form.elements.namedItem('department').onchange = (event) => {
        const options = auth.studyOptions(event.target.value);
        const year = form.elements.namedItem('year');
        const semester = form.elements.namedItem('semester');
        year.innerHTML = yearOptions(options.years, year.value);
        semester.innerHTML = semesterOptions(options.semesters, semester.value);
      };
      form.onsubmit = (event) => {
        event.preventDefault();
        const result = auth.register(Object.fromEntries(new FormData(form)));
        if (result.error) {
          const notice = form.querySelector('#register-error');
          notice.dataset.draftMessage = result.error;
          notice.textContent = t(result.error);
          return;
        }
        SWBOT.ui.toastMessage('auth.registered');
        location.hash = '#/login';
      };
    },
  };
})();
