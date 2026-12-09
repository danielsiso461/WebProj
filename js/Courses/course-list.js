window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, courseName, lang, number } = SWBOT.i18n;
  SWBOT.courses = SWBOT.courses || {};

  let selected = null;
  let selectedScope = null;
  const pickers = {};

  function selectionActions(course, curriculum) {
    const { gradeCourses, scheduleCourses } = SWBOT.cache.get();
    const code = course.code;
    return [
      ['grades', gradeCourses, 'courses.addToGrades', 'courses.removeFromGrades'],
      ['schedule', scheduleCourses, 'courses.addToSchedule', 'courses.removeFromSchedule'],
    ].map(([kind, selections, add, remove]) => {
      const selected = Object.hasOwn(selections, code);
      return `<button type="button" data-course-action="${kind}" data-code="${esc(code)}"
        data-department="${esc(curriculum?.department ?? '')}" data-academic-year="${esc(curriculum?.academicYear ?? '')}"
        aria-pressed="${selected}" class="${cls.btnGhost} text-xs">${esc(t(selected ? remove : add))}</button>`;
    }).join('');
  }

  function selectCourse(kind, code, on, curriculum) {
    if (kind === 'grades') return SWBOT.grades.rules.setPick(code, on, curriculum);
    return SWBOT.schedule.rules.setPick(code, on, curriculum);
  }

  function pickerState(kind) {
    return pickers[kind] ??= {
      query: '',
      department: kind === 'schedule' ? SWBOT.cache.get().user?.department ?? 'all' : 'all',
      semester: 'all',
    };
  }

  function options(values, selected) {
    return values.map(([value, label]) => (
      `<option value="${esc(value)}" ${value === selected ? 'selected' : ''}>${esc(label)}</option>`
    )).join('');
  }

  SWBOT.courses.resetView = () => {
    selected = null;
    selectedScope = null;
    delete pickers.grades;
    delete pickers.schedule;
    SWBOT.courses.CourseSearch.reset();
  };

  function drawList(root) {
    SWBOT.courses.CourseList.render(root.querySelector('#cp-list'), selected, (code) => {
      selected = code;
      selectedScope = null;
      draw(root);
    });
  }

  function draw(root) {
    drawList(root);
    SWBOT.courses.CourseDetails.render(root.querySelector('#cp-details'), selected, selectedScope);
  }

  SWBOT.courses.CourseList = {
    selectionActions,
    bindSelectionActions(root) {
      root.querySelectorAll('[data-course-action]').forEach((button) => {
        button.onclick = () => {
          const { courseAction: kind, code, department, academicYear } = button.dataset;
          const { gradeCourses, scheduleCourses } = SWBOT.cache.get();
          const on = !Object.hasOwn(kind === 'grades' ? gradeCourses : scheduleCourses, code);
          selectCourse(kind, code, on, { department, academicYear });
        };
      });
    },

    showDetails(code, scope) {
      if (!SWBOT.api.course(code)) return;
      selected = code;
      selectedScope = scope && SWBOT.api.curriculum(code, scope.department, scope.academicYear);
      if (location.hash !== '#/courses') location.hash = '#/courses';
    },

    renderPicker(root, kind) {
      const view = pickerState(kind);
      const catalog = SWBOT.api.courses();
      const semesters = [...new Set(catalog.flatMap((course) =>
        course.curricula?.map(({ semester }) => semester) ?? [course.semester]
      ).filter(Number.isFinite))].sort((a, b) => a - b);
      const id = `picker-${kind}`;
      const isSchedule = kind === 'schedule';
      root.innerHTML = `
        <form id="${id}" class="space-y-2">
          <input id="${id}-query" type="search" class="${cls.input}" dir="auto" value="${esc(view.query)}"
            aria-label="${esc(t('courses.searchLabel'))}" placeholder="${esc(t('courses.searchPlaceholder'))}" />
          ${isSchedule ? `<div class="grid gap-2 sm:grid-cols-2">
            <select id="${id}-department" class="${cls.input}" aria-label="${esc(t('schedule.departmentFilter'))}">
              ${options([['all', t('schedule.allDepartments')], ...SWBOT.user.Auth.departments.map((d) => [d, t('department.' + d)])], view.department)}
            </select>
            <select id="${id}-semester" class="${cls.input}" aria-label="${esc(t('courses.filterSemester'))}">
              ${options([['all', t('courses.allSemesters')], ...semesters.map((s) => [String(s), t('academic.semester', { semester: number(s) })])], view.semester)}
            </select>
          </div>` : ''}
          <select id="${id}-course" class="${cls.input}" aria-label="${esc(t('courses.pickCourse'))}"></select>
          <button type="submit" class="${cls.btn}">${esc(t(isSchedule ? 'courses.addToSchedule' : 'courses.addToGrades'))}</button>
        </form>`;
      const form = root.querySelector('form');
      const query = root.querySelector('#' + id + '-query');
      const department = root.querySelector('#' + id + '-department');
      const semester = root.querySelector('#' + id + '-semester');
      const select = root.querySelector('#' + id + '-course');
      const add = root.querySelector('button');
      function matchingScope(course) {
        const preferred = SWBOT.user.Auth.currentUser()?.department;
        const matches = course.curricula.filter((item) =>
          (view.department === 'all' || item.department === view.department) &&
          (view.semester === 'all' || String(item.semester) === view.semester));
        return matches.find((item) => item.department === preferred) ?? matches[0];
      }

      function drawOptions() {
        view.query = query.value;
        view.department = department?.value ?? 'all';
        view.semester = semester?.value ?? 'all';
        const selections = SWBOT.cache.get()[isSchedule ? 'scheduleCourses' : 'gradeCourses'];
        const courses = catalog.filter((course) => !Object.hasOwn(selections, course.code) &&
          SWBOT.courses.CourseSearch.matches(course, view.query) && matchingScope(course));
        select.innerHTML = options([
          ['', t(courses.length ? 'courses.pickCourse' : 'courses.noneMatching')],
          ...courses.map((course) => [course.code, `${course.code} · ${courseName(course)}`]),
        ], select.value || '');
        select.disabled = !courses.length;
        add.disabled = !select.value;
      }
      query.oninput = drawOptions;
      if (department) department.onchange = drawOptions;
      if (semester) semester.onchange = drawOptions;
      select.onchange = () => { add.disabled = !select.value; };
      form.onsubmit = (event) => {
        event.preventDefault();
        const course = SWBOT.api.course(select.value);
        if (course) selectCourse(kind, course.code, true, matchingScope(course));
      };
      drawOptions();
    },

    renderPage(root) {
      root.innerHTML = `
        <h1 class="${cls.h1}">${esc(t('courses.title'))}</h1>
        ${lang() !== 'he' ? `<p class="${cls.muted} mb-3">${esc(t('courses.nameTranslation'))}</p>` : ''}
        <div class="grid gap-6 lg:grid-cols-5">
          <section class="min-w-0 space-y-3 lg:col-span-3">
            <div id="cp-search"></div>
            <div id="cp-sources" class="space-y-1"></div>
            <div id="cp-list" class="${cls.card} px-4 py-2"></div>
          </section>
          <aside id="cp-details" class="${cls.card} min-w-0 lg:col-span-2 lg:sticky lg:top-20 lg:self-start"></aside>
        </div>`;
      const search = SWBOT.courses.CourseSearch;
      const update = () => {
        search.renderSources(root.querySelector('#cp-sources'));
        draw(root);
      };
      search.render(root.querySelector('#cp-search'), update);
      update();
    },

    render(root, selectedCode, onSelect) {
      const list = SWBOT.courses.CourseSearch.filtered();
      if (!list.length) {
        root.innerHTML = `<p class="${cls.muted} py-6 text-center">${esc(t('courses.noneMatching'))}</p>`;
        return;
      }
      root.innerHTML = `
        <ul class="divide-y divide-slate-100">
          ${list.map((course) => {
            const code = esc(course.code);
            const curriculum = SWBOT.courses.CourseSearch.curriculum(course);
            const semester = curriculum.semester === null ? t('courses.unknown')
              : t('academic.semester', { semester: number(curriculum.semester) });
            const credits = curriculum.credits === null ? t('courses.unknown')
              : t('academic.credits', { credits: number(curriculum.credits) });
            const type = curriculum.elective === null ? null
              : t(curriculum.elective ? 'academic.elective' : 'academic.required');
            const facts = [t('department.' + curriculum.department), semester, type, credits].filter(Boolean).join(' · ');
            return `
              <li class="flex flex-wrap items-center justify-between gap-3 py-3 ${course.code === selectedCode ? 'bg-indigo-50' : ''}">
                <button data-details="${code}" class="min-w-0 text-start">
                  <span class="block font-medium" dir="auto">${esc(courseName({ ...course, name: curriculum.name }))}</span>
                  <span class="block text-xs text-slate-500"><bdi dir="ltr">${code}</bdi> · ${esc(facts)}</span>
                </button>
                <div class="flex flex-wrap gap-2">${selectionActions(course, curriculum)}</div>
              </li>`;
          }).join('')}
        </ul>`;
      root.querySelectorAll('[data-details]').forEach((button) => {
        button.onclick = () => onSelect(button.dataset.details);
      });
      this.bindSelectionActions(root);
    },
  };
})();
