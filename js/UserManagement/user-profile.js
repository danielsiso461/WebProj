window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const t = (...args) => SWBOT.i18n.t(...args);
  SWBOT.user = SWBOT.user || {};

  function details(items) {
    return `<dl class="grid grid-cols-2 gap-3 text-sm">${items.map(([label, value, direction = 'auto']) => `
      <div class="min-w-0">
        <dt class="text-slate-500">${t(label)}</dt>
        <dd class="break-words font-medium"><bdi dir="${direction}">${esc(value)}</bdi></dd>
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
        ['auth.name', profile.name],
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
        <h1 class="${cls.h1}">${t('auth.profileTitle')}</h1>
        <div class="grid gap-6 md:grid-cols-3">
          ${isStudent ? `<section class="${cls.card} md:col-span-2">
            <h2 class="${cls.h2}">${t('auth.academicDetails')}</h2>
            ${details(academics)}
          </section>` : ''}
          <section class="${cls.card} space-y-3${isStudent ? '' : ' md:col-span-2'}">
            <h2 class="${cls.h2}">${t('auth.account')}</h2>
            ${details(account)}
            <button id="up-logout" class="${cls.btnGhost} w-full">${t('logout')}</button>
          </section>
        </div>
        ${isStudent ? '<div id="up-edit" class="mt-6"></div><div id="up-progress" class="mt-6 grid items-start gap-6 md:grid-cols-2"></div>' : ''}`;

      root.querySelector('#up-logout').onclick = () => auth.logout();
      if (!isStudent) return;

      SWBOT.user.AcademicProgress.render(root.querySelector('#up-progress'), profile);

      const options = auth.studyOptions(profile.department);
      const { yearOptions, semesterOptions } = SWBOT.user.StudyFields;
      root.querySelector('#up-edit').innerHTML = `
        <form id="profile-form" class="${cls.card} max-w-2xl space-y-4" novalidate>
          <h2 class="${cls.h2}">${t('auth.editProfile')}</h2>
          <div class="grid gap-4 sm:grid-cols-2">
            <label class="block text-sm font-medium">${t('auth.name')}
              <input name="name" dir="auto" required autocomplete="name" value="${esc(profile.name)}" class="${cls.input}" />
            </label>
            <label class="block text-sm font-medium">${t('auth.studentId')}
              <input name="studentId" dir="ltr" required inputmode="numeric" value="${esc(profile.studentId)}" class="${cls.input}" />
            </label>
            <label class="block text-sm font-medium">${t('auth.year')}
              <select name="year" class="${cls.input}">${yearOptions(options.years, profile.year)}</select>
            </label>
            <label class="block text-sm font-medium">${t('auth.semester')}
              <select name="semester" class="${cls.input}">${semesterOptions(options.semesters, profile.semester)}</select>
            </label>
          </div>
          <p id="profile-error" role="alert" data-draft-message class="text-sm text-rose-700"></p>
          <button class="${cls.btn}" type="submit">${t('auth.saveProfile')}</button>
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
