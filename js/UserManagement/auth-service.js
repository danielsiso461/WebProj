window.SWBOT = window.SWBOT || {};

(function () {
  SWBOT.user = SWBOT.user || {};

  const ADMIN_USERNAME = 'admin';
  const ADMIN_PASSWORD = 'SWBotAdmin123!';
  const DEMO_STUDENT_USERNAME = 'student';
  const DEFAULT_STUDY_OPTIONS = Object.freeze({
    years: Object.freeze([1, 2, 3, 4]),
    semesters: Object.freeze([1, 2, 3, 4, 5, 6, 7, 8]),
  });
  const DEPARTMENTS = Object.freeze({
    softwareEngineering: DEFAULT_STUDY_OPTIONS,
    computerScience: DEFAULT_STUDY_OPTIONS,
    informationSystems: DEFAULT_STUDY_OPTIONS,
  });
  const accounts = new Map([
    [DEMO_STUDENT_USERNAME, {
      password: 'Student123!',
      profile: Object.freeze({
        role: 'student',
        username: DEMO_STUDENT_USERNAME,
        name: DEMO_STUDENT_USERNAME,
        studentId: '100000',
        department: 'softwareEngineering',
        year: 1,
        semester: 1,
      }),
    }],
  ]);
  let currentProfile = null;
  const PROGRESS_STATUSES = new Set(['completed', 'passed', 'failed']);
  const EMPTY_ACADEMICS = Object.freeze({
    progress: Object.freeze({}),
    preferences: Object.freeze({ credits: null, interest: '', curriculumYear: '' }),
  });

  function normalizeUsername(username) {
    return typeof username === 'string' ? username.normalize('NFKC').trim().toLowerCase() : '';
  }

  function normalizeStudentId(studentId) {
    return String(studentId ?? '').trim()
      .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660))
      .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x6f0));
  }

  function studyOptions(department) {
    return Object.hasOwn(DEPARTMENTS, department) ? DEPARTMENTS[department] : DEFAULT_STUDY_OPTIONS;
  }

  function studentFields({ name, studentId, department, year, semester }) {
    name = typeof name === 'string' ? name.trim() : '';
    studentId = normalizeStudentId(studentId);
    if (!name || !studentId || !department || !year || !semester) return { error: 'auth.error.required' };
    if (!/^\d+$/.test(studentId)) return { error: 'auth.error.studentId' };

    const options = studyOptions(department);
    year = Number(year);
    semester = Number(semester);
    if (!Object.hasOwn(DEPARTMENTS, department) || !options.years.includes(year) || !options.semesters.includes(semester)) {
      return { error: 'auth.error.study' };
    }
    return { fields: { name, studentId, department, year, semester } };
  }

  function setSession(profile) {
    currentProfile = profile;
    SWBOT.bus.emit('auth:changed', currentProfile);
  }

  SWBOT.user.Auth = {
    departments: Object.freeze(Object.keys(DEPARTMENTS)),
    studyOptions,
    currentUser() {
      return currentProfile;
    },
    canAccess(route) {
      const publicRoute = route === 'login' || route === 'register';
      if (!currentProfile) return publicRoute;
      const adminRoute = route === 'admin' || route.startsWith('admin/');
      return !publicRoute && (!adminRoute || currentProfile.role === 'admin');
    },
    register(input = {}) {
      const username = normalizeUsername(input.username);
      const { password, confirmPassword } = input;
      if (!username || typeof password !== 'string' || typeof confirmPassword !== 'string' ||
          !password.trim() || !confirmPassword.trim()) {
        return { error: 'auth.error.required' };
      }
      if (username === ADMIN_USERNAME) return { error: 'auth.error.reserved' };
      if (!/^[\p{L}\p{N}][\p{L}\p{N}\p{M}._-]{2,31}$/u.test(username)) return { error: 'auth.error.username' };
      if (accounts.has(username)) return { error: 'auth.error.duplicate' };
      if ([...password].length < 6) return { error: 'auth.error.passwordLength' };
      if (password !== confirmPassword) return { error: 'auth.error.passwordMatch' };
      const { error, fields } = studentFields(input);
      if (error) return { error };
      accounts.set(username, {
        password,
        profile: Object.freeze({ ...fields, username, role: 'student' }),
      });
      return { username };
    },
    login(rawUsername, password) {
      const username = normalizeUsername(rawUsername);
      if (!username || !password) return { error: 'auth.error.required' };
      if (username === ADMIN_USERNAME) {
        if (password !== ADMIN_PASSWORD) return { error: 'auth.error.credentials' };
        const profile = Object.freeze({ username, name: username, role: 'admin' });
        setSession(profile);
        return { profile };
      }
      const account = accounts.get(username);
      if (!account || account.password !== password) return { error: 'auth.error.credentials' };
      setSession(account.profile);
      return { profile: account.profile };
    },
    updateProfile(input) {
      if (currentProfile?.role !== 'student') return { error: 'auth.error.denied' };
      const { error, fields } = studentFields({ ...input, department: currentProfile.department });
      if (error) return { error };
      currentProfile = Object.freeze({ ...currentProfile, ...fields });
      accounts.get(currentProfile.username).profile = currentProfile;
      SWBOT.bus.emit('data:changed', SWBOT.cache.get());
      return { profile: currentProfile };
    },
    academics() {
      return accounts.get(currentProfile?.username)?.academics ?? EMPTY_ACADEMICS;
    },
    updateCourseProgress(code, status) {
      if (currentProfile?.role !== 'student') return { error: 'auth.error.denied' };
      code = normalizeStudentId(code);
      if (!/^\d{4,8}$/.test(code) || (status !== '' && !PROGRESS_STATUSES.has(status))) {
        return { error: 'progress.invalidCourse' };
      }
      const account = accounts.get(currentProfile.username);
      const academics = this.academics();
      const progress = { ...academics.progress };
      if (status) progress[code] = status;
      else delete progress[code];
      account.academics = Object.freeze({ ...academics, progress: Object.freeze(progress) });
      SWBOT.bus.emit('data:changed', SWBOT.cache.get());
      return {};
    },
    updateAcademicPreferences(input) {
      if (currentProfile?.role !== 'student') return { error: 'auth.error.denied' };
      const credits = input.credits === '' ? null : Number(input.credits);
      const interest = typeof input.interest === 'string' ? input.interest.trim() : '';
      const curriculumYear = typeof input.curriculumYear === 'string' ? input.curriculumYear : '';
      if ((credits !== null && (!Number.isFinite(credits) || credits <= 0 || credits > 60)) ||
          interest.length > 100 || (curriculumYear && !/^\d{4}-\d{4}$/.test(curriculumYear))) {
        return { error: 'progress.invalidPreferences' };
      }
      const account = accounts.get(currentProfile.username);
      account.academics = Object.freeze({
        ...this.academics(),
        preferences: Object.freeze({ credits, interest, curriculumYear }),
      });
      SWBOT.bus.emit('data:changed', SWBOT.cache.get());
      return {};
    },
    logout() {
      setSession(null);
    },
  };
})();
