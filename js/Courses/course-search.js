window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, courseName, number, searchText } = SWBOT.i18n;
  SWBOT.courses = SWBOT.courses || {};

  const defaults = { q: '', semester: 'all', type: 'all' };
  const state = { ...defaults };

  SWBOT.courses.CourseSearch = {
    matches(course, query) {
      const q = searchText(query);
      return !q || course.code.startsWith(q) ||
        ['he', 'ar', 'en'].some((language) => searchText(courseName(course, language)).includes(q)) ||
        (course.lecturers || []).some((lecturer) => searchText(lecturer).includes(q));
    },

    filtered() {
      return SWBOT.api.courses().filter(
        (course) => SWBOT.courses.CourseSearch.matches(course, state.q) &&
          (state.semester === 'all' || String(course.semester) === state.semester) &&
          (state.type === 'all' || (state.type === 'elective') === course.elective),
      );
    },

    reset() {
      Object.assign(state, defaults);
    },

    render(root, onChange) {
      const semesters = [...new Set(SWBOT.api.courses().map((course) => course.semester))].sort((a, b) => a - b)
        .map((semester) => `<option value="${semester}" ${state.semester === String(semester) ? 'selected' : ''}>${esc(t('academic.semester', { semester: number(semester) }))}</option>`)
        .join('');
      root.innerHTML = `
        <div class="grid gap-2 sm:grid-cols-3">
          <input id="cs-q" dir="auto" type="search" placeholder="${esc(t('courses.searchPlaceholder'))}" value="${esc(state.q)}" aria-label="${esc(t('courses.searchLabel'))}" class="${cls.input} min-w-0 sm:col-span-3" />
          <select id="cs-sem" aria-label="${esc(t('courses.filterSemester'))}" class="${cls.input}">
            <option value="all">${esc(t('courses.allSemesters'))}</option>${semesters}
          </select>
          <select id="cs-type" aria-label="${esc(t('courses.filterType'))}" class="${cls.input} sm:col-span-2">
            <option value="all" ${state.type === 'all' ? 'selected' : ''}>${esc(t('courses.allTypes'))}</option>
            <option value="required" ${state.type === 'required' ? 'selected' : ''}>${esc(t('courses.requiredOnly'))}</option>
            <option value="elective" ${state.type === 'elective' ? 'selected' : ''}>${esc(t('courses.electiveOnly'))}</option>
          </select>
        </div>`;
      const q = root.querySelector('#cs-q');
      const sem = root.querySelector('#cs-sem');
      const type = root.querySelector('#cs-type');
      const update = () => {
        state.q = q.value;
        state.semester = sem.value;
        state.type = type.value;
        onChange();
      };
      q.oninput = update;
      sem.onchange = update;
      type.onchange = update;
    },
  };
})();
