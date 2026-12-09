window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { courseName, date, lang, number, t } = SWBOT.i18n;
  SWBOT.admin = SWBOT.admin || {};

  const STATUS = ['verified-official', 'cached-official', 'supplemental', 'demonstration', 'unverified'];
  const ERRORS = { credential: 'catalogAdmin.badPassword', busy: 'catalogAdmin.busy', disabled: 'catalogAdmin.unavailable' };
  const PAGE_SIZE = 20;
  const filters = { department: 'all', semester: 'all', year: 'all', status: 'all' };
  const refreshState = { program: 'all', pending: false, message: null, result: null };
  let activeRoot;
  let updateView;
  let page = 0;

  const isAdmin = () => SWBOT.user.Auth.currentUser()?.role === 'admin';
  const verification = (record) => STATUS.includes(record.verificationStatus) ? record.verificationStatus : 'unverified';
  const programName = ({ department }) => t('department.' + department);

  const unknown = () => t('courses.unknown');
  const showNumber = (value) => Number.isFinite(value) ? number(value) : unknown();
  const showCodes = (value) => Array.isArray(value) ? value.join(', ') || t('courses.noRequirements') : unknown();

  function option(value, label, selected) {
    return `<option value="${esc(value)}"${String(value) === selected ? ' selected' : ''}>${esc(label)}</option>`;
  }

  function sourceLink(url, label = url) {
    // Import records are public institutional sources. Never turn an unknown protocol into a link.
    if (!/^https:\/\/(?:w3\.|info\.)?braude\.ac\.il\//.test(url || '')) return esc(unknown());
    return `<a class="underline break-all" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
  }

  function recordDetails({ course, record }) {
    const official = { ...course, name: record.name };
    const displayName = courseName(official);
    const type = record.elective === null ? unknown() : t(record.elective ? 'academic.elective' : 'academic.required');
    const snapshot = SWBOT.api.timetableObservation(course.code, record.department, record.academicYear);
    const fields = [
      [t('courses.curriculumYear'), record.academicYear],
      [t('academic.semesterLabel'), showNumber(record.semester)],
      [t('courses.type'), type],
      [t('academic.lecture'), showNumber(record.lecture)],
      [t('academic.tutorial'), showNumber(record.tutorial)],
      [t('academic.lab'), showNumber(record.lab)],
      [t('courses.prerequisites'), showCodes(record.prerequisites)],
      [t('courses.corequisites'), showCodes(record.corequisites)],
      [t('courses.lecturer'), course.lecturers.join(', ') || unknown()],
      [t('catalogAdmin.currentGroups'), t('courses.noOfficialGroups')],
    ];
    if (lang() !== 'he' && displayName !== record.name) fields.unshift([t('catalogAdmin.originalName'), record.name]);
    return `
      <li class="admin-data">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h3 class="font-semibold"><bdi>${esc(displayName)}</bdi> <bdi dir="ltr" class="ui-muted">${esc(course.code)}</bdi></h3>
          <span class="text-sm">${esc(t('catalogAdmin.status.' + verification(record)))}</span>
        </div>
        <p class="${cls.muted} text-sm">${esc(programName(record))} · <bdi dir="ltr">${esc(record.academicYear)}</bdi> · ${esc(t('academic.creditsLabel'))} ${esc(showNumber(record.credits))}</p>
        ${lang() !== 'he' && displayName !== record.name ? `<p class="${cls.muted} text-sm">${esc(t('catalogAdmin.translation'))}</p>` : ''}
        <p class="text-sm">${sourceLink(record.sourceUrl)}</p>
        <p class="text-sm">${esc(t('courses.lastChecked', { date: record.retrievedAt ? date(record.retrievedAt) : unknown() }))}</p>
        <details>
          <summary class="cursor-pointer">${esc(t('catalogAdmin.fields'))}</summary>
          <dl class="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            ${fields.map(([label, value]) => `<div><dt class="font-medium">${esc(label)}</dt><dd><bdi>${esc(value)}</bdi></dd></div>`).join('')}
          </dl>
          <p class="mt-2"><strong>${esc(t('catalogAdmin.description'))}</strong> <bdi>${esc(record.description || unknown())}</bdi></p>
          ${record.requirementsText ? `<p><strong>${esc(t('courses.requirementsText'))}</strong> <bdi lang="he">${esc(record.requirementsText)}</bdi></p>` : ''}
          ${snapshot ? `<p>${esc(t('courses.timetableObservation'))} · ${esc(date(snapshot.retrievedAt))} · ${sourceLink(snapshot.sourceUrl)}</p>` : ''}
        </details>
      </li>`;
  }

  function renderLastRetrieval(root) {
    const programs = SWBOT.api.catalogCoverage().filter(({ department }) => filters.department === 'all' || department === filters.department);
    root.innerHTML = programs.map((program) => `
      <li>
        <h4 class="font-semibold">${esc(programName(program))} · <bdi dir="ltr">${esc(program.academicYear)}</bdi></h4>
        <p class="${cls.muted}">${esc(t('courses.lastChecked', { date: program.retrievedAt ? date(program.retrievedAt) : unknown() }))}</p>
        <dl>
          ${[
            ['report.courseCount', program.count],
            ['report.verifiedCount', program.verified],
            ['report.cachedCount', program.cached],
            ['report.unverifiedCount', program.unverified],
          ].map(([key, value]) => `<dt>${esc(t(key))}</dt><dd><bdi>${esc(showNumber(value))}</bdi></dd>`).join('')}
        </dl>
        ${sourceLink(program.sourceUrl, t('catalogAdmin.officialSource'))}
      </li>`).join('');
  }

  function renderRefreshFeedback(root) {
    const status = root.querySelector('#admin-catalog-status');
    if (!status) return;
    const message = refreshState.pending ? 'catalogAdmin.loading' : refreshState.message;
    const result = refreshState.result;
    const params = result ? { count: number(result.count), date: date(result.retrievedAt) } : {};
    status.textContent = message ? t(message, params) : '';
    root.querySelector('#admin-catalog-refresh-program').disabled = refreshState.pending;
    for (const field of root.querySelectorAll('.admin-catalog-refresh-form :is(input, button)')) field.disabled = refreshState.pending;
    const button = root.querySelector('#admin-catalog-refresh');
    if (button?.dataset.available === 'true') button.disabled = refreshState.pending;
  }

  function renderRefresh(root) {
    const area = root.querySelector('#admin-catalog-refresh-options');
    const program = root.querySelector('#admin-catalog-refresh-program');
    program.onchange = () => { refreshState.program = program.value; };
    SWBOT.api.catalogRefreshAvailable().then((available) => {
      if (!area.isConnected || !isAdmin()) return;
      area.innerHTML = `
        <button id="admin-catalog-refresh" data-available="${available}" type="button" class="${cls.btn}"
          ${available ? 'aria-controls="admin-catalog-confirm" aria-expanded="false"' : 'disabled'}>${esc(t('catalogAdmin.refresh'))}</button>
        ${available ? `
          <form id="admin-catalog-confirm" class="admin-catalog-refresh-form" autocomplete="off" hidden>
            <label>${esc(t('catalogAdmin.credential'))}
              <input class="${cls.input}" name="password" type="password" autocomplete="off" autocapitalize="off" maxlength="128" dir="ltr" required />
            </label>
            <button type="submit" class="${cls.btn}">${esc(t('catalogAdmin.confirmRefresh'))}</button>
          </form>` : `<p class="${cls.muted}">${esc(t('catalogAdmin.unavailable'))}</p>`}`;
      renderRefreshFeedback(root);
      if (!available) return;
      const button = area.querySelector('#admin-catalog-refresh');
      const form = area.querySelector('form');
      const field = form.elements.password;
      button.onclick = () => {
        form.hidden = !form.hidden;
        button.setAttribute('aria-expanded', String(!form.hidden));
        if (!form.hidden) field.focus();
        else field.value = '';
      };
      form.onsubmit = async (event) => {
        event.preventDefault();
        if (!isAdmin() || refreshState.pending) return;
        const password = field.value;
        field.value = '';
        refreshState.pending = true;
        refreshState.message = null;
        renderRefreshFeedback(root);
        const result = await SWBOT.api.refreshCatalog(program.value, password);
        refreshState.pending = false;
        refreshState.message = result.error ? ERRORS[result.error] || 'catalogAdmin.failed' : 'catalogAdmin.done';
        refreshState.result = result.error ? null : result;
        if (!isAdmin()) return;
        if (activeRoot?.isConnected) renderRefreshFeedback(activeRoot);
        if (result.error) {
          if (form.isConnected) field.focus();
          return;
        }
        form.hidden = true;
        button.setAttribute('aria-expanded', 'false');
        if (button.isConnected) button.focus();
        updateView?.();
      };
    });
  }

  SWBOT.admin.DataManagement = {
    render(root) {
      if (!isAdmin()) {
        root.replaceChildren();
        return;
      }
      activeRoot = root;
      const records = () => SWBOT.api.courses().flatMap((course) => course.curricula.map((record) => ({ course, record })));
      const all = records();
      const programs = SWBOT.api.academicPrograms();
      const years = [...new Set(programs.map(({ academicYear }) => academicYear))].sort().reverse();
      const semesters = [...new Set(all.map(({ record }) => record.semester).filter(Number.isFinite))].sort((a, b) => a - b);
      const programOptions = (selected) => programs.map((program) => option(program.department, programName(program), selected)).join('');
      root.innerHTML = `
        <div class="space-y-4">
          <p class="${cls.muted}">${esc(t('courses.cachedCatalog'))}</p>
          <section class="admin-data space-y-3" aria-labelledby="admin-catalog-refresh-title">
            <h2 id="admin-catalog-refresh-title" class="${cls.h2}">${esc(t('catalogAdmin.refreshTitle'))}</h2>
            <div>
              <label for="admin-catalog-refresh-program">${esc(t('catalogAdmin.refreshProgram'))}</label>
              <select id="admin-catalog-refresh-program" class="${cls.input}">${option('all', t('courses.allDepartments'), refreshState.program)}${programOptions(refreshState.program)}</select>
            </div>
            <div id="admin-catalog-refresh-options" class="space-y-2">${esc(t('catalogAdmin.checking'))}</div>
            <p id="admin-catalog-status" role="status"></p>
            <h3 class="font-medium">${esc(t('catalogAdmin.lastRetrieval'))}</h3>
            <ul id="admin-catalog-last-retrieval" class="admin-catalog-programs"></ul>
          </section>
          <section class="space-y-3" aria-labelledby="admin-catalog-records">
            <h2 id="admin-catalog-records" class="${cls.h2}">${esc(t('catalogAdmin.records'))}</h2>
            <div class="admin-form-grid">
              <label>${esc(t('courses.filterDepartment'))}
                <select id="admin-catalog-program" class="${cls.input}">
                  ${option('all', t('courses.allDepartments'), filters.department)}${programOptions(filters.department)}
                </select>
              </label>
              <label>${esc(t('courses.filterSemester'))}
                <select id="admin-catalog-semester" class="${cls.input}">
                  ${option('all', t('courses.allSemesters'), filters.semester)}
                  ${semesters.map((item) => option(item, number(item), filters.semester)).join('')}
                </select>
              </label>
              <label>${esc(t('courses.curriculumYear'))}
                <select id="admin-catalog-year" class="${cls.input}">
                  ${option('all', t('courses.allCurriculumYears'), filters.year)}
                  ${years.map((year) => option(year, year, filters.year)).join('')}
                </select>
              </label>
              <label>${esc(t('catalogAdmin.verification'))}
                <select id="admin-catalog-verification" class="${cls.input}">
                  ${option('all', t('catalogAdmin.allVerifications'), filters.status)}
                  ${STATUS.map((status) => option(status, t('catalogAdmin.status.' + status), filters.status)).join('')}
                </select>
              </label>
            </div>
            <div id="admin-catalog-results"></div>
          </section>
          <section class="admin-data">
            <button id="data-reset" type="button" class="${cls.btnGhost}">${esc(t('admin.reset'))}</button>
          </section>
        </div>`;

      const results = root.querySelector('#admin-catalog-results');
      function redraw() {
        if (!results.isConnected) return;
        const matching = records().filter(({ record }) =>
          (filters.department === 'all' || record.department === filters.department) &&
          (filters.semester === 'all' || String(record.semester) === filters.semester) &&
          (filters.year === 'all' || record.academicYear === filters.year) &&
          (filters.status === 'all' || verification(record) === filters.status));
        if (!matching.length) {
          results.innerHTML = `<p class="${cls.muted}" role="status">${esc(t('courses.noneMatching'))}</p>`;
          return;
        }
        const lastPage = Math.ceil(matching.length / PAGE_SIZE) - 1;
        page = Math.min(page, lastPage);
        const first = page * PAGE_SIZE;
        const last = Math.min(first + PAGE_SIZE, matching.length);
        results.innerHTML = `
          <p class="mb-2 ${cls.muted}" role="status">${esc(t('catalogAdmin.range', {
            first: number(first + 1), last: number(last), total: number(matching.length),
          }))}</p>
          <ul class="space-y-2">${matching.slice(first, last).map(recordDetails).join('')}</ul>
          ${lastPage ? `<div class="mt-3 flex flex-wrap gap-2">
            <button type="button" data-catalog-page="previous" class="${cls.btnGhost}" ${page === 0 ? 'disabled' : ''}>${esc(t('catalogAdmin.previous'))}</button>
            <button type="button" data-catalog-page="next" class="${cls.btnGhost}" ${page === lastPage ? 'disabled' : ''}>${esc(t('catalogAdmin.next'))}</button>
          </div>` : ''}`;
        for (const button of results.querySelectorAll('[data-catalog-page]')) {
          button.onclick = () => {
            const direction = button.dataset.catalogPage;
            page += direction === 'next' ? 1 : -1;
            redraw();
            (results.querySelector(`[data-catalog-page="${direction}"]:not(:disabled)`) ||
              results.querySelector('[data-catalog-page]:not(:disabled)'))?.focus();
          };
        }
      }

      for (const [key, id] of Object.entries({
        department: 'admin-catalog-program', semester: 'admin-catalog-semester',
        year: 'admin-catalog-year', status: 'admin-catalog-verification',
      })) {
        const select = root.querySelector('#' + id);
        select.onchange = () => {
          filters[key] = select.value;
          page = 0;
          updateView();
        };
      }
      root.querySelector('#data-reset').onclick = () => {
        if (!isAdmin() || !confirm(t('admin.confirmReset'))) return;
        SWBOT.cache.reset();
        SWBOT.ui.toastMessage('admin.resetDone');
      };
      const lastRetrieval = root.querySelector('#admin-catalog-last-retrieval');
      updateView = () => {
        if (!lastRetrieval.isConnected) return;
        renderLastRetrieval(lastRetrieval);
        redraw();
      };
      updateView();
      renderRefreshFeedback(root);
      renderRefresh(root);
    },
  };
})();
