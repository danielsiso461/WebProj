window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, courseName } = SWBOT.i18n;
  const statusOptions = ['completed', 'passed', 'failed'];
  SWBOT.user = SWBOT.user || {};

  function handleSubmit(form, save) {
    form.onsubmit = (event) => {
      event.preventDefault();
      const { error } = save(Object.fromEntries(new FormData(form)));
      if (error) {
        const notice = form.querySelector('[role="alert"]');
        notice.dataset.draftMessage = error;
        notice.textContent = t(error);
      } else {
        SWBOT.ui.toastMessage('progress.saved');
      }
    };
  }

  SWBOT.user.AcademicProgress = {
    render(root, profile) {
      const auth = SWBOT.user.Auth;
      const { progress, preferences } = auth.academics();
      const list = SWBOT.api.courses().filter((course) =>
        course.curricula?.some((record) => record.department === profile.department));
      const years = [...new Set(list.flatMap(({ curricula }) => curricula
        .filter((record) => record.department === profile.department)
        .map((record) => record.academicYear)
        .filter(Boolean)))].sort().reverse();
      const entries = Object.entries(progress);
      root.innerHTML = `
        <section class="student-profile__panel">
          <h2 class="${cls.h2}">${esc(t('progress.title'))}</h2>
          <p class="student-form-note">${esc(t('progress.note'))}</p>
          <form id="progress-form" novalidate>
            <div class="student-fields student-fields--pair">
              <label class="student-field">${esc(t('progress.courseCode'))}
                <input name="code" type="text" inputmode="numeric" dir="ltr" list="progress-courses" class="${cls.input}" maxlength="8" />
              </label>
              <datalist id="progress-courses">
                ${list.map((course) => `<option value="${esc(course.code)}">${esc(courseName(course))}</option>`).join('')}
              </datalist>
              <label class="student-field">${esc(t('progress.result'))}
                <select name="status" class="${cls.input}">
                  ${statusOptions.map((status) => `<option value="${status}">${esc(t('progress.status.' + status))}</option>`).join('')}
                </select>
              </label>
            </div>
            <p id="progress-error" class="student-form-error" role="alert" data-draft-message></p>
            <div class="student-actions">
              <button type="submit" class="${cls.btn}">${esc(t('progress.saveResult'))}</button>
            </div>
          </form>
          ${entries.length ? `<ul class="student-profile__records">${entries.map(([code, status]) => {
            const name = courseName(SWBOT.api.course(code));
            return `<li>
              <div><bdi class="student-course-code">${esc(code)}</bdi> <bdi>${esc(name)}</bdi>
                <div class="student-form-note">${esc(t('progress.status.' + status))}</div></div>
              <button type="button" class="${cls.btnGhost}" data-progress-remove="${esc(code)}" aria-label="${esc(t('progress.removeCourse', { code }))}">${esc(t('progress.remove'))}</button>
            </li>`;
          }).join('')}</ul>` : `<p class="student-form-note student-profile__empty">${esc(t('progress.empty'))}</p>`}
        </section>
        <section class="student-profile__panel">
          <h2 class="${cls.h2}">${esc(t('progress.preferences'))}</h2>
          <form id="preferences-form" novalidate>
            <div class="student-fields student-fields--pair">
              <label class="student-field">${esc(t('progress.year'))}
                <select name="curriculumYear" class="${cls.input}">
                  <option value="">${esc(t('progress.latestYear'))}</option>
                  ${years.map((year) => `<option value="${esc(year)}" ${year === preferences.curriculumYear ? 'selected' : ''}>${esc(year)}</option>`).join('')}
                </select>
              </label>
              <label class="student-field">${esc(t('progress.workload'))}
                <input name="credits" class="${cls.input}" type="number" min="0.5" max="60" step="any" value="${esc(preferences.credits ?? '')}" />
              </label>
              <label class="student-field student-field--full">${esc(t('progress.interest'))}
                <input name="interest" class="${cls.input}" maxlength="100" dir="auto" value="${esc(preferences.interest)}" />
              </label>
            </div>
            <p id="preferences-error" class="student-form-error" role="alert" data-draft-message></p>
            <div class="student-actions">
              <button type="submit" class="${cls.btn}">${esc(t('progress.savePreferences'))}</button>
            </div>
          </form>
        </section>`;
      handleSubmit(root.querySelector('#progress-form'), ({ code, status }) => auth.updateCourseProgress(code, status));
      handleSubmit(root.querySelector('#preferences-form'), (input) => auth.updateAcademicPreferences(input));
      for (const button of root.querySelectorAll('[data-progress-remove]')) {
        button.onclick = () => auth.updateCourseProgress(button.dataset.progressRemove, '');
      }
    },
  };
})();
