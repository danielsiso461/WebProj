window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, courseName } = SWBOT.i18n;
  SWBOT.schedule = SWBOT.schedule || {};

  SWBOT.schedule.CourseGroupSelector = {
    render(root) {
      const picks = SWBOT.cache.get().picks;
      const courses = Object.keys(picks).map((code) => SWBOT.api.course(code)).filter(Boolean);
      if (!courses.length) {
        root.innerHTML = `<h2 class="${cls.h2}">${esc(t('schedule.chooseGroups'))}</h2><p class="${cls.muted}">${esc(t('schedule.noCourses'))}</p>`;
        return;
      }
      const { group, meeting } = SWBOT.schedule.display;
      root.innerHTML = `
        <h2 class="${cls.h2}">${esc(t('schedule.chooseGroups'))}</h2>
        <ul class="space-y-3">
          ${courses.map((course) => {
            const code = course.code;
            const name = courseName(course);
            const options = SWBOT.api.groups(code).map((entry) => {
              const times = entry.meetings.map((item) => meeting(item, true)).join(' · ') ||
                t('academic.noScheduledMeetings');
              return `<option value="${esc(entry.id)}" ${entry.id === picks[code] ? 'selected' : ''}>${esc(group(entry.id))} · ${esc(times)}</option>`;
            }).join('');
            return `
              <li class="rounded-lg bg-slate-50 p-3">
                <div class="mb-1 flex items-center justify-between gap-2">
                  <span class="min-w-0 text-sm font-medium" dir="auto">${esc(name)}</span>
                  <button data-remove="${esc(code)}" class="shrink-0 text-xs text-rose-600 hover:underline">${esc(t('academic.remove'))}</button>
                </div>
                <select data-group="${esc(code)}" aria-label="${esc(t('schedule.groupLabel', { course: name }))}" class="${cls.input}">${options}</select>
              </li>`;
          }).join('')}
        </ul>`;
      root.querySelectorAll('[data-group]').forEach((select) => {
        select.onchange = () => SWBOT.schedule.rules.setGroup(select.dataset.group, select.value);
      });
      root.querySelectorAll('[data-remove]').forEach((button) => {
        button.onclick = () => SWBOT.schedule.rules.setPick(button.dataset.remove, false);
      });
    },
  };
})();
