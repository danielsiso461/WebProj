window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, courseName, number, date } = SWBOT.i18n;
  SWBOT.courses = SWBOT.courses || {};

  SWBOT.courses.CourseDetails = {
    render(root, code, selectedScope) {
      const course = code && SWBOT.api.course(code);
      if (!course) {
        root.innerHTML = `<p class="${cls.muted}">${esc(t('courses.pickDetails'))}</p>`;
        return;
      }
      const curriculum = selectedScope || SWBOT.courses.CourseSearch.curriculum(course) ||
        SWBOT.api.curriculum(code, SWBOT.user.Auth.currentUser()?.department) || SWBOT.api.curriculum(code);
      const groups = SWBOT.api.groups(code, curriculum.department, curriculum.academicYear);
      const observation = SWBOT.api.timetableObservation(code, curriculum.department, curriculum.academicYear);
      const courseType = curriculum.elective === null ? t('courses.unknown')
        : t(curriculum.elective ? 'academic.elective' : 'academic.required');
      const showNumber = (value) => value === null ? t('courses.unknown') : number(value);
      const showRequirements = (codes) => codes === null ? t('courses.unknown')
        : codes.length ? codes.join(', ') : t('courses.noRequirements');
      const hours = ['lecture', 'tutorial', 'lab']
        .map((type) => t('academic.meetingHours', {
          type: t('academic.' + type), hours: showNumber(curriculum[type]),
        })).join(' · ');
      root.innerHTML = `
        <h2 class="${cls.h2}" dir="auto">${esc(courseName({ ...course, name: curriculum.name }))}</h2>
        <p class="${cls.muted} mb-3">${esc(t('department.' + curriculum.department))} · <bdi>${esc(curriculum.academicYear)}</bdi></p>
        <dl class="mb-4 grid grid-cols-2 gap-3 text-sm">
          <div><dt class="text-slate-500">${esc(t('courses.code'))}</dt><dd class="font-medium"><bdi dir="ltr">${esc(course.code)}</bdi></dd></div>
          <div><dt class="text-slate-500">${esc(t('academic.semesterLabel'))}</dt><dd class="font-medium">${esc(showNumber(curriculum.semester))}</dd></div>
          <div><dt class="text-slate-500">${esc(t('courses.type'))}</dt><dd class="font-medium">${esc(courseType)}</dd></div>
          <div><dt class="text-slate-500">${esc(t('academic.creditsLabel'))}</dt><dd class="font-medium">${esc(showNumber(curriculum.credits))}</dd></div>
          <div class="col-span-2"><dt class="text-slate-500">${esc(t('courses.weeklyHours'))}</dt><dd class="font-medium">${esc(hours)}</dd></div>
          <div><dt class="text-slate-500">${esc(t('courses.prerequisites'))}</dt><dd dir="auto">${esc(showRequirements(curriculum.prerequisites))}</dd></div>
          <div><dt class="text-slate-500">${esc(t('courses.corequisites'))}</dt><dd dir="auto">${esc(showRequirements(curriculum.corequisites))}</dd></div>
          ${curriculum.requirementsText ? `<div class="col-span-2"><dt class="text-slate-500">${esc(t('courses.requirementsText'))}</dt><dd lang="he" dir="rtl">${esc(curriculum.requirementsText)}</dd></div>` : ''}
        </dl>
        <p class="mb-3 text-sm">
          <a class="underline" href="${esc(curriculum.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(t('courses.officialSource'))}</a>
          ${curriculum.retrievedAt ? ` · ${esc(t('courses.lastChecked', { date: date(curriculum.retrievedAt) }))}` : ''}
        </p>
        ${observation ? `<details class="mb-4 rounded-lg bg-slate-50 p-2 text-sm">
          <summary class="cursor-pointer font-medium">${esc(t('courses.timetableObservation'))} · ${esc(date(observation.retrievedAt))}</summary>
          <p class="${cls.muted} mt-2">${esc(t('courses.observationNote'))}</p>
          <ul class="my-2 space-y-1">${observation.sections.map((section) => `<li>
            <bdi dir="ltr">${esc(section.sectionId)}</bdi> · ${esc(t('academic.' + section.type))} ·
            ${esc(t('academic.semester', { semester: number(section.semester) }))} ·
            ${section.meetings.map((meeting) => `${esc(t('academic.day.' + meeting.day))} <bdi dir="ltr">${esc(meeting.start)}–${esc(meeting.end)}</bdi>`).join(' · ')}
          </li>`).join('')}</ul>
          <a class="underline" href="${esc(observation.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(t('courses.timetableSource'))}</a>
        </details>` : ''}
        <p class="${cls.muted} mb-2">${esc(t('courses.noOfficialGroups'))}</p>
        ${groups.length ? `<h3 class="mb-2 text-sm font-bold">${esc(t('courses.groups'))} <span class="font-normal text-slate-500">(${esc(t('academic.demoData'))})</span></h3>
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
        </ul>` : ''}
        <div class="flex flex-wrap gap-2">${SWBOT.courses.CourseList.selectionActions(course, curriculum)}</div>`;
      SWBOT.courses.CourseList.bindSelectionActions(root);
    },
  };
})();
