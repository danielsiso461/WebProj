window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const t = (...args) => SWBOT.i18n.t(...args);
  SWBOT.user = SWBOT.user || {};

  function details(items) {
    return `<dl class="student-profile__details">${items.map(([label, value, direction = 'auto']) => `
      <div>
        <dt>${esc(t(label))}</dt>
        <dd><bdi dir="${direction}">${esc(value)}</bdi></dd>
      </div>`).join('')}</dl>`;
  }

  SWBOT.user.UserProfile = {
    render(root) {
      const auth = SWBOT.user.Auth;
      const profile = auth.currentUser();
      if (!profile) return;
      const isStudent = profile.role === 'student';
      const account = [
        ['auth.username', profile.username],
        ['auth.role', t(isStudent ? 'auth.studentRole' : 'auth.adminRole')],
      ];
      const picked = isStudent ? Object.entries(SWBOT.cache.get().scheduleCourses) : [];
      const creditValues = picked.map(([code, { curriculumScope }]) => SWBOT.api.curriculum(
        code, curriculumScope?.department ?? profile.department, curriculumScope?.academicYear,
      )?.credits);
      const knownCredits = creditValues.filter(Number.isFinite);
      const credits = knownCredits.reduce((sum, value) => sum + value, 0);
      const academics = isStudent ? [
        ['auth.studentId', profile.studentId, 'ltr'],
        ['auth.department', t('department.' + profile.department)],
        ['auth.year', t('auth.yearValue', { number: SWBOT.i18n.number(profile.year) })],
        ['auth.semester', t('auth.semesterValue', { number: SWBOT.i18n.number(profile.semester) })],
        ['auth.coursesPicked', SWBOT.i18n.number(picked.length), 'ltr'],
        ['auth.creditsPicked', knownCredits.length === creditValues.length
          ? SWBOT.i18n.number(credits)
          : t('progress.partialCredits', { credits: SWBOT.i18n.number(credits) })],
      ] : [];

      root.innerHTML = `
        <div class="student-profile">
          <header class="student-profile__heading">
            <h1 class="${cls.h1}">${esc(t('auth.profileTitle'))}</h1>
            ${isStudent ? `<p><bdi>${esc(profile.name)}</bdi></p>` : ''}
          </header>
          <div class="student-profile__summary">
            ${isStudent ? `<section class="student-profile__academics">
              <h2 class="${cls.h2}">${esc(t('auth.academicDetails'))}</h2>
              ${details(academics)}
            </section>` : ''}
            <section class="student-profile__account">
              <h2 class="${cls.h2}">${esc(t('auth.account'))}</h2>
              ${details(account)}
              <button id="up-logout" type="button" class="${cls.btnGhost}">${esc(t('logout'))}</button>
            </section>
          </div>
          ${isStudent ? '<div id="up-edit" class="student-profile__edit"></div><div id="up-progress" class="student-profile__progress"></div>' : ''}
        </div>`;

      root.querySelector('#up-logout').onclick = () => auth.logout();
      if (!isStudent) return;

      SWBOT.user.AcademicProgress.render(root.querySelector('#up-progress'), profile);

      const options = auth.studyOptions(profile.department);
      const { yearOptions, semesterOptions } = SWBOT.user.StudyFields;
      root.querySelector('#up-edit').innerHTML = `
        <form id="profile-form" novalidate>
          <h2 class="${cls.h2}">${esc(t('auth.editProfile'))}</h2>
          <div class="student-fields student-fields--pair">
            <label class="student-field">${esc(t('auth.name'))}
              <input name="name" dir="auto" required autocomplete="name" value="${esc(profile.name)}" class="${cls.input}" />
            </label>
            <label class="student-field">${esc(t('auth.studentId'))}
              <input name="studentId" dir="ltr" required inputmode="numeric" value="${esc(profile.studentId)}" class="${cls.input}" />
            </label>
            <label class="student-field">${esc(t('auth.year'))}
              <select name="year" class="${cls.input}">${yearOptions(options.years, profile.year)}</select>
            </label>
            <label class="student-field">${esc(t('auth.semester'))}
              <select name="semester" class="${cls.input}">${semesterOptions(options.semesters, profile.semester)}</select>
            </label>
          </div>
          <p id="profile-error" role="alert" data-draft-message class="student-form-error"></p>
          <div class="student-actions">
            <button class="${cls.btn}" type="submit">${esc(t('auth.saveProfile'))}</button>
          </div>
        </form>`;

      const form = root.querySelector('#profile-form');
      form.onsubmit = (event) => {
        event.preventDefault();
        const { error } = auth.updateProfile(Object.fromEntries(new FormData(form)));
        if (error) {
          const notice = form.querySelector('#profile-error');
          notice.dataset.draftMessage = error;
          notice.textContent = t(error);
          return;
        }
        SWBOT.ui.toastMessage('auth.profileSaved');
      };
    },
  };
})();
