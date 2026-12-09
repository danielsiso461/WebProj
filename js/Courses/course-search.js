window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, date, courseName, number, searchText } = SWBOT.i18n;
  SWBOT.courses = SWBOT.courses || {};

  const defaults = { q: '', department: null, year: 'all', semester: 'all', type: 'all' };
  const state = { ...defaults };

  function department() {
    return state.department ?? SWBOT.user.Auth.currentUser()?.department ?? 'all';
  }

  function inScope(record) {
    return (department() === 'all' || record.department === department()) &&
      (state.year === 'all' || state.year === record.academicYear) &&
      (state.semester === 'all' || state.semester === String(record.semester)) &&
      (state.type === 'all' || record.elective === (state.type === 'elective'));
  }

  function option(value, label, current) {
    return `<option value="${esc(value)}" ${String(value) === current ? 'selected' : ''}>${esc(label)}</option>`;
  }

  SWBOT.courses.CourseSearch = {
    matches(course, query) {
      const q = searchText(query);
      return !q || course.code.startsWith(q) ||
        ['he', 'ar', 'en'].some((language) => searchText(courseName(course, language)).includes(q)) ||
        course.curricula.some((record) => searchText(record.name).includes(q)) ||
        (course.lecturers || []).some((lecturer) => searchText(lecturer).includes(q));
    },

    curriculum(course) {
      return course.curricula.find(inScope) || null;
    },

    filtered() {
      return SWBOT.api.courses().filter((course) => this.matches(course, state.q) && this.curriculum(course));
    },

    reset() {
      Object.assign(state, defaults);
    },

    renderSources(root) {
      const programs = SWBOT.api.academicPrograms().filter((program) =>
        (department() === 'all' || program.department === department()) &&
        (state.year === 'all' || program.academicYear === state.year));
      root.innerHTML = programs.length ? `
        <p class="${cls.muted}">${esc(t('courses.cachedCatalog'))}</p>
        <ul class="academic-catalog-source-list">
          ${programs.map((program) => `<li>
            <a href="${esc(program.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(t('department.' + program.department))} · <bdi>${esc(program.academicYear)}</bdi></a>
            <span> · ${esc(t('courses.lastChecked', { date: date(program.retrievedAt) }))}</span>
          </li>`).join('')}
        </ul>` : '';
    },

    render(root, onChange) {
      const programs = SWBOT.api.academicPrograms();
      const years = [...new Set(programs.map((program) => program.academicYear))].sort().reverse();
      const semesters = [...new Set(SWBOT.api.courses().flatMap((course) =>
        course.curricula.map((record) => record.semester)).filter(Number.isFinite))].sort((a, b) => a - b);
      root.innerHTML = `
        <div class="academic-catalog-filters">
          <label class="academic-filter-search">${esc(t('courses.searchLabel'))}
            <input id="cs-q" dir="auto" type="search" placeholder="${esc(t('courses.searchPlaceholder'))}" value="${esc(state.q)}" class="${cls.input}" />
          </label>
          <label>${esc(t('courses.filterDepartment'))}
            <select id="cs-dept" class="${cls.input}">
            ${option('all', t('courses.allDepartments'), department())}
            ${SWBOT.user.Auth.departments.map((id) => option(id, t('department.' + id), department())).join('')}
            </select>
          </label>
          <label>${esc(t('courses.curriculumYear'))}
            <select id="cs-year" class="${cls.input}">
            ${option('all', t('courses.allCurriculumYears'), state.year)}
            ${years.map((year) => option(year, year, state.year)).join('')}
            </select>
          </label>
          <label>${esc(t('courses.filterSemester'))}
            <select id="cs-sem" class="${cls.input}">
            ${option('all', t('courses.allSemesters'), state.semester)}
            ${semesters.map((semester) => option(semester, t('academic.semester', { semester: number(semester) }), state.semester)).join('')}
            </select>
          </label>
          <label>${esc(t('courses.filterType'))}
            <select id="cs-type" class="${cls.input}">
            ${option('all', t('courses.allTypes'), state.type)}
            ${option('required', t('courses.requiredOnly'), state.type)}
            ${option('elective', t('courses.electiveOnly'), state.type)}
            </select>
          </label>
        </div>`;
      const fields = {
        q: root.querySelector('#cs-q'),
        department: root.querySelector('#cs-dept'),
        year: root.querySelector('#cs-year'),
        semester: root.querySelector('#cs-sem'),
        type: root.querySelector('#cs-type'),
      };
      for (const [key, field] of Object.entries(fields)) {
        const update = () => {
          state[key] = field.value;
          onChange();
        };
        if (key === 'q') field.oninput = update;
        else field.onchange = update;
      }
    },
  };
})();
