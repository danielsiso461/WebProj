window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc, toastMessage } = SWBOT.ui;
  const { t, courseName } = SWBOT.i18n;
  SWBOT.schedule = SWBOT.schedule || {};

  function manualForm(code, manualMeetings) {
    const { days, types } = SWBOT.schedule.rules;
    const { meeting } = SWBOT.schedule.display;
    return `
      <details class="mt-2" ${manualMeetings.length ? 'open' : ''}>
        <summary class="cursor-pointer text-sm font-medium">${esc(t('schedule.manualEntry'))}</summary>
        <p class="${cls.muted} mt-2">${esc(t('schedule.manualNotice'))}</p>
        <ul>
          ${manualMeetings.map((entry) => `
            <li class="flex items-center justify-between gap-2 py-1 text-sm">
              <span>${esc(meeting(entry, true))}</span>
              <button type="button" data-remove-meeting="${esc(entry.id)}" data-code="${esc(code)}"
                class="text-xs text-rose-700 hover:underline">${esc(t('academic.remove'))}</button>
            </li>`).join('')}
        </ul>
        <form id="manual-${esc(code)}" data-manual-course="${esc(code)}" class="mt-2 space-y-2">
          <div class="grid gap-2 sm:grid-cols-2">
            <label class="text-sm">${esc(t('schedule.day'))}
              <select name="day" class="${cls.input}">
                ${days.map((day) => `<option value="${day}">${esc(t('academic.day.' + day))}</option>`).join('')}
              </select>
            </label>
            <label class="text-sm">${esc(t('schedule.meetingType'))}
              <select name="type" class="${cls.input}">
                ${types.map((type) => `<option value="${type}">${esc(t('academic.' + type))}</option>`).join('')}
              </select>
            </label>
            <label class="text-sm">${esc(t('schedule.start'))}
              <input name="start" type="time" dir="ltr" required class="${cls.input}" />
            </label>
            <label class="text-sm">${esc(t('schedule.end'))}
              <input name="end" type="time" dir="ltr" required class="${cls.input}" />
            </label>
          </div>
          <button type="submit" class="${cls.btnGhost}">${esc(t('schedule.addMeeting'))}</button>
        </form>
      </details>`;
  }

  function groupOptions(groups, code, name, selectedIds) {
    const { group, meeting } = SWBOT.schedule.display;
    const { types, groupType } = SWBOT.schedule.rules;
    return ['bundle', ...types].map((type) => {
      const items = groups.filter((item) => groupType(item) === type);
      if (!items.length) return '';
      const label = type === 'bundle' ? t('schedule.groupBundle') : t('academic.' + type);
      return `
        <label class="mt-2 block text-sm">${esc(label)}
          <select data-group="${esc(code)}" data-group-type="${type}" aria-label="${esc(t('schedule.groupTypeLabel', { course: name, type: label }))}" class="${cls.input}">
            <option value="">${esc(t('schedule.chooseGroup'))}</option>
            ${items.map((item) => {
              const times = item.meetings.map((entry) => meeting(entry, true)).join(' · ');
              const display = [group(item.id), times, item.verificationStatus === 'verified' ? '' : t('academic.demoData')].filter(Boolean).join(' · ');
              return `<option value="${esc(item.id)}" ${selectedIds.includes(item.id) ? 'selected' : ''}>${esc(display)}</option>`;
            }).join('')}
          </select>
        </label>`;
    }).join('');
  }

  SWBOT.schedule.CourseGroupSelector = {
    render(root) {
      const list = Object.entries(SWBOT.cache.get().scheduleCourses);
      const heading = `<h2 class="${cls.h2}">${esc(t('schedule.chooseGroups'))}</h2>`;
      if (!list.length) {
        root.innerHTML = heading + `<p class="${cls.muted}">${esc(t('schedule.noCourses'))}</p>`;
        return;
      }
      root.innerHTML = `${heading}
        <ul class="space-y-3">
          ${list.map(([code, selection]) => {
            const course = SWBOT.api.course(code);
            const name = course ? courseName(course) : code;
            const groups = SWBOT.schedule.rules.groupsFor(code, selection).filter(({ meetings }) => meetings.length);
            return `
              <li class="rounded-lg bg-slate-50 p-3">
                <div class="mb-1 flex items-center justify-between gap-2">
                  <span class="min-w-0 text-sm font-medium" dir="auto">${esc(name)}</span>
                  <button type="button" data-remove-course="${esc(code)}" class="shrink-0 text-xs text-rose-700 hover:underline">${esc(t('academic.remove'))}</button>
                </div>
                ${groups.some((group) => group.verificationStatus === 'verified') ? '' : `<p class="${cls.muted}">${esc(t('schedule.noOfficialGroups'))}</p>`}
                ${selection.manualMeetings.length || groups.some((group) => selection.groupIds.includes(group.id)) ? '' : `<p class="${cls.muted}">${esc(t('schedule.pending'))}</p>`}
                ${groupOptions(groups, code, name, selection.groupIds)}
                ${manualForm(code, selection.manualMeetings)}
              </li>`;
          }).join('')}
        </ul>
        <button type="button" data-clear-schedule class="${cls.btnGhost} mt-3">${esc(t('schedule.clear'))}</button>`;
      const rules = SWBOT.schedule.rules;
      root.querySelectorAll('[data-group]').forEach((select) => {
        select.onchange = () => rules.setGroup(select.dataset.group, select.dataset.groupType, select.value);
      });
      root.querySelectorAll('[data-remove-course]').forEach((button) => {
        button.onclick = () => rules.setPick(button.dataset.removeCourse, false);
      });
      root.querySelectorAll('[data-manual-course]').forEach((form) => {
        form.onsubmit = (event) => {
          event.preventDefault();
          const fields = new FormData(form);
          if (!rules.addManual(form.dataset.manualCourse, {
            day: Number(fields.get('day')), typeId: fields.get('type'), start: fields.get('start'), end: fields.get('end'),
          })) toastMessage('schedule.invalidTimes');
        };
      });
      root.querySelectorAll('[data-remove-meeting]').forEach((button) => {
        button.onclick = () => rules.removeManual(button.dataset.code, button.dataset.removeMeeting);
      });
      root.querySelector('[data-clear-schedule]').onclick = () => rules.clear();
    },
  };
})();
