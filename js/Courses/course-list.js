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
        aria-pressed="${selected}" class="academic-action">
          <span class="academic-action-mark" aria-hidden="true">${selected ? '✓' : '+'}</span>
          ${esc(t(selected ? remove : add))}
        </button>`;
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
      root.querySelector('#cp-details-heading').focus();
    });
  }

  function draw(root) {
    drawList(root);
    const details = root.querySelector('#cp-details');
    SWBOT.courses.CourseDetails.render(details, selected, selectedScope);
    const close = details.querySelector('[data-close-course-details]');
    if (close) close.onclick = () => {
      const code = selected;
      selected = null;
      selectedScope = null;
      draw(root);
      const opener = root.querySelector(`[data-details="${CSS.escape(code)}"]`);
      (opener || root.querySelector('#cp-count')).focus();
    };
  }

  SWBOT.courses.CourseList = {
    selectionActions,
    bindSelectionActions(root) {
      root.querySelectorAll('[data-course-action]').forEach((button) => {
        button.onclick = () => {
          const { courseAction: kind, code, department, academicYear } = button.dataset;
          const { gradeCourses, scheduleCourses } = SWBOT.cache.get();
          const on = !Object.hasOwn(kind === 'grades' ? gradeCourses : scheduleCourses, code);
          const hadFocus = button === document.activeElement;
          selectCourse(kind, code, on, { department, academicYear });
          if (hadFocus && root.id && !button.isConnected) {
            const updatedRoot = document.getElementById(root.id);
            const selector = `[data-course-action="${kind}"][data-code="${CSS.escape(code)}"]`;
            updatedRoot?.querySelector(selector)?.focus({ preventScroll: true });
          }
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
        <form id="${id}" class="academic-picker academic-picker--${kind}">
          <input id="${id}-query" type="search" class="${cls.input}" dir="auto" value="${esc(view.query)}"
            aria-label="${esc(t('courses.searchLabel'))}" placeholder="${esc(t('courses.searchPlaceholder'))}" />
          ${isSchedule ? `<div class="academic-picker-filters">
            <select id="${id}-department" class="${cls.input}" aria-label="${esc(t('schedule.departmentFilter'))}">
              ${options([['all', t('schedule.allDepartments')], ...SWBOT.user.Auth.departments.map((d) => [d, t('department.' + d)])], view.department)}
            </select>
            <select id="${id}-semester" class="${cls.input}" aria-label="${esc(t('courses.filterSemester'))}">
              ${options([['all', t('courses.allSemesters')], ...semesters.map((s) => [String(s), t('academic.semester', { semester: number(s) })])], view.semester)}
            </select>
          </div>` : ''}
          <div class="academic-picker-add">
            <select id="${id}-course" class="${cls.input}" aria-label="${esc(t('courses.pickCourse'))}"></select>
            <button type="submit" class="${cls.btn}">${esc(t(isSchedule ? 'courses.addToSchedule' : 'courses.addToGrades'))}</button>
          </div>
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
        <div class="academic-catalog">
          <h1 class="${cls.h1}">${esc(t('courses.title'))}</h1>
          <div id="cp-search"></div>
          <div id="cp-sources" class="academic-catalog-sources"></div>
          ${lang() !== 'he' ? `<p class="academic-translated-note">${esc(t('courses.nameTranslation'))}</p>` : ''}
          <div class="academic-catalog-body">
            <aside id="cp-details" class="academic-catalog-details" aria-label="${esc(t('courses.details'))}"></aside>
            <section class="academic-catalog-results" aria-labelledby="cp-count">
              <h2 id="cp-count" class="academic-catalog-count" tabindex="-1" aria-live="polite"></h2>
              <div id="cp-list"></div>
            </section>
          </div>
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
      root.parentElement.querySelector('#cp-count').textContent = t('courses.resultCount', { count: number(list.length) });
      if (!list.length) {
        root.innerHTML = `<p class="academic-empty">${esc(t('courses.noneMatching'))}</p>`;
        return;
      }
      root.innerHTML = `
        <ul class="academic-course-list">
          ${list.map((course) => {
            const code = esc(course.code);
            const curriculum = SWBOT.courses.CourseSearch.curriculum(course);
            const semester = curriculum.semester === null ? t('courses.unknown')
              : t('academic.semester', { semester: number(curriculum.semester) });
            const credits = curriculum.credits === null ? t('courses.unknown')
              : t('academic.credits', { credits: number(curriculum.credits) });
            const type = curriculum.elective === null ? null
              : t(curriculum.elective ? 'academic.elective' : 'academic.required');
            const active = course.code === selectedCode;
            return `
              <li class="academic-course-row${active ? ' is-current' : ''}">
                <button type="button" data-details="${code}" class="academic-course-name"
                  aria-controls="cp-details" ${active ? 'aria-current="true"' : ''}>
                  <span class="academic-course-identity"><bdi dir="ltr">${code}</bdi><bdi>${esc(courseName({ ...course, name: curriculum.name }))}</bdi></span>
                  <span class="academic-course-meta">${esc(t('department.' + curriculum.department))} · ${esc(semester)}</span>
                </button>
                <div class="academic-course-facts">
                  <span>${esc(credits)}</span>
                  ${type ? `<span class="academic-course-type${curriculum.elective ? ' is-elective' : ''}">${esc(type)}</span>` : ''}
                </div>
                <div class="academic-course-actions">${selectionActions(course, curriculum)}</div>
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
