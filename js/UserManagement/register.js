window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const t = (...args) => SWBOT.i18n.t(...args);
  const fieldsByError = {
    'auth.error.username': 'username',
    'auth.error.reserved': 'username',
    'auth.error.duplicate': 'username',
    'auth.error.passwordLength': 'password',
    'auth.error.passwordMatch': 'confirmPassword',
    'auth.error.studentId': 'studentId',
    'auth.error.study': 'department',
  };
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
        <div class="student-registration">
          <header class="student-registration__heading">
            <img class="student-auth-logo" src="assets/sw-bot-logo.svg" width="56" height="56" alt="" />
            <div>
              <h1 class="${cls.h1}">${esc(t('auth.registerTitle'))}</h1>
              <p class="student-form-note">${esc(t('auth.temporaryNotice'))}</p>
            </div>
          </header>
          <form id="register-form" class="student-registration__form" novalidate>
            <fieldset class="student-registration__group" aria-describedby="register-personal-error">
              <legend>${esc(t('auth.personalDetails'))}</legend>
              <div class="student-fields student-fields--pair">
                <label class="student-field">${esc(t('auth.name'))}
                  <input name="name" type="text" autocomplete="name" dir="auto" required class="${cls.input}" />
                </label>
                <label class="student-field">${esc(t('auth.studentId'))}
                  <input name="studentId" inputmode="numeric" dir="ltr" required class="${cls.input}" />
                </label>
              </div>
              <p id="register-personal-error" role="alert" data-draft-message class="student-form-error"></p>
            </fieldset>
            <fieldset class="student-registration__group" aria-describedby="register-academic-error">
              <legend>${esc(t('auth.academicDetails'))}</legend>
              <div class="student-fields student-fields--pair">
                <label class="student-field student-field--full">${esc(t('auth.department'))}
                  <select name="department" data-refresh-options required class="${cls.input}">
                    <option value="">${esc(t('auth.selectDepartment'))}</option>
                    ${auth.departments.map((department) => `<option value="${esc(department)}">${esc(t('department.' + department))}</option>`).join('')}
                  </select>
                </label>
                <label class="student-field">${esc(t('auth.year'))}
                  <select name="year" required class="${cls.input}">${yearOptions(years)}</select>
                </label>
                <label class="student-field">${esc(t('auth.semester'))}
                  <select name="semester" required class="${cls.input}">${semesterOptions(semesters)}</select>
                </label>
              </div>
              <p id="register-academic-error" role="alert" data-draft-message class="student-form-error"></p>
            </fieldset>
            <fieldset class="student-registration__group" aria-describedby="register-error">
              <legend>${esc(t('auth.account'))}</legend>
              <div class="student-fields student-fields--pair">
                <label class="student-field student-field--full">${esc(t('auth.username'))}
                  <input name="username" type="text" autocomplete="username" dir="auto" required class="${cls.input}" />
                </label>
                <label class="student-field">${esc(t('auth.password'))}
                  <input name="password" type="password" autocomplete="new-password" dir="ltr" required minlength="6" class="${cls.input}" />
                </label>
                <label class="student-field">${esc(t('auth.confirmPassword'))}
                  <input name="confirmPassword" type="password" autocomplete="new-password" dir="ltr" required minlength="6" class="${cls.input}" />
                </label>
              </div>
              <p id="register-error" role="alert" data-draft-message class="student-form-error"></p>
            </fieldset>
            <div class="student-actions">
              <button class="${cls.btn}" type="submit">${esc(t('auth.register'))}</button>
              <a href="#/login" class="student-text-link">${esc(t('auth.backToLogin'))}</a>
            </div>
          </form>
        </div>`;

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
          for (const notice of form.querySelectorAll('[data-draft-message]')) {
            notice.dataset.draftMessage = '';
            notice.textContent = '';
          }
          form.querySelector('[aria-invalid="true"]')?.removeAttribute('aria-invalid');
          const field = result.error === 'auth.error.required'
            ? Array.from(form.elements).find((entry) => entry.required && !entry.value.trim())
            : form.elements.namedItem(fieldsByError[result.error] || '');
          const notice = field?.closest('fieldset').querySelector('[data-draft-message]') || form.querySelector('#register-error');
          notice.dataset.draftMessage = result.error;
          notice.textContent = t(result.error);
          if (field) {
            field.setAttribute('aria-invalid', 'true');
            field.focus();
          }
          return;
        }
        SWBOT.ui.toastMessage('auth.registered');
        location.hash = '#/login';
      };
    },
  };
})();
