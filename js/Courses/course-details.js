window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, courseName, number } = SWBOT.i18n;
  SWBOT.courses = SWBOT.courses || {};

  SWBOT.courses.CourseDetails = {
    render(root, code) {
      const course = code && SWBOT.api.course(code);
      if (!course) {
        root.innerHTML = `<p class="${cls.muted}">${esc(t('courses.pickDetails'))}</p>`;
        return;
      }
      const picked = code in SWBOT.cache.get().picks;
      const groups = SWBOT.api.groups(code);
      const hours = ['lecture', 'tutorial', 'lab']
        .filter((type) => course[type] > 0)
        .map((type) => t('academic.meetingHours', { type: t('academic.' + type), hours: number(course[type]) }))
        .join(' · ') || t('courses.noHours');
      root.innerHTML = `
        <h2 class="${cls.h2}" dir="auto">${esc(courseName(course))}</h2>
        <dl class="mb-4 grid grid-cols-2 gap-3 text-sm">
          <div><dt class="text-slate-500">${esc(t('courses.code'))}</dt><dd class="font-medium"><bdi dir="ltr">${esc(course.code)}</bdi></dd></div>
          <div><dt class="text-slate-500">${esc(t('academic.semesterLabel'))}</dt><dd class="font-medium">${esc(number(course.semester))}</dd></div>
          <div><dt class="text-slate-500">${esc(t('courses.type'))}</dt><dd class="font-medium">${esc(t(course.elective ? 'academic.elective' : 'academic.required'))}</dd></div>
          <div><dt class="text-slate-500">${esc(t('academic.creditsLabel'))}</dt><dd class="font-medium">${esc(number(course.credits))}</dd></div>
          <div class="col-span-2"><dt class="text-slate-500">${esc(t('courses.weeklyHours'))}</dt><dd class="font-medium">${esc(hours)}</dd></div>
        </dl>
        <h3 class="mb-2 text-sm font-bold">${esc(t('courses.groups'))} <span class="font-normal text-slate-500">(${esc(t('academic.demoData'))})</span></h3>
        <ul class="mb-4 space-y-2 text-sm">
          ${groups.map((group) => {
            const times = group.meetings.map((meeting) => SWBOT.schedule.display.meeting(meeting, true)).join(' · ') ||
              t('academic.noScheduledMeetings');
            const lecturer = group.missingLecturer ? t('courses.missingLecturer') : group.lecturer;
            return `<li class="rounded-lg bg-slate-50 p-2">
              <span class="font-medium">${esc(SWBOT.schedule.display.group(group.id))}</span> · ${esc(t('courses.lecturer'))}: <bdi>${esc(lecturer)}</bdi><br />
              <span class="text-slate-600">${esc(times)}</span>
            </li>`;
          }).join('')}
        </ul>
        <button id="cd-toggle" class="${picked ? cls.btnGhost : cls.btn} w-full">${esc(t(picked ? 'courses.removeFromSchedule' : 'courses.addToSchedule'))}</button>`;
      root.querySelector('#cd-toggle').onclick = () => SWBOT.schedule.rules.setPick(code, !picked);
    },
  };
})();
