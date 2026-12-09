window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, courseName, number, date } = SWBOT.i18n;
  SWBOT.courses = SWBOT.courses || {};

  SWBOT.courses.CourseDetails = {
    render(root, code, selectedScope) {
      const course = code && SWBOT.api.course(code);
      if (!course) {
        root.innerHTML = `<div class="academic-details-placeholder">
          <h2 class="${cls.h2}">${esc(t('courses.details'))}</h2>
          <p class="${cls.muted}">${esc(t('courses.pickDetails'))}</p>
        </div>`;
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
        <div class="academic-details-heading">
          <p class="academic-course-meta"><bdi dir="ltr">${esc(course.code)}</bdi> · ${esc(t('department.' + curriculum.department))} · <bdi>${esc(curriculum.academicYear)}</bdi></p>
          <div class="academic-details-title">
            <h2 id="cp-details-heading" tabindex="-1" class="${cls.h2}"><bdi>${esc(courseName({ ...course, name: curriculum.name }))}</bdi></h2>
            <button type="button" data-close-course-details class="academic-details-close">${esc(t('courses.closeDetails'))}</button>
          </div>
          <div class="academic-course-actions">${SWBOT.courses.CourseList.selectionActions(course, curriculum)}</div>
        </div>
        <dl class="academic-detail-facts">
          <div><dt>${esc(t('academic.semesterLabel'))}</dt><dd>${esc(showNumber(curriculum.semester))}</dd></div>
          <div><dt>${esc(t('courses.type'))}</dt><dd>${esc(courseType)}</dd></div>
          <div><dt>${esc(t('academic.creditsLabel'))}</dt><dd>${esc(showNumber(curriculum.credits))}</dd></div>
          <div class="academic-detail-wide"><dt>${esc(t('courses.weeklyHours'))}</dt><dd>${esc(hours)}</dd></div>
        </dl>
        ${curriculum.description ? `<section class="academic-detail-section">
          <h3>${esc(t('courses.description'))}</h3>
          <p lang="he" dir="rtl">${esc(curriculum.description)}</p>
        </section>` : ''}
        <section class="academic-detail-section">
          <h3>${esc(t('courses.requirements'))}</h3>
          <dl class="academic-detail-facts">
            <div><dt>${esc(t('courses.prerequisites'))}</dt><dd><bdi>${esc(showRequirements(curriculum.prerequisites))}</bdi></dd></div>
            <div><dt>${esc(t('courses.corequisites'))}</dt><dd><bdi>${esc(showRequirements(curriculum.corequisites))}</bdi></dd></div>
            ${curriculum.requirementsText ? `<div class="academic-detail-wide"><dt>${esc(t('courses.requirementsText'))}</dt><dd lang="he" dir="rtl">${esc(curriculum.requirementsText)}</dd></div>` : ''}
          </dl>
        </section>
        <p class="academic-detail-source">
          <a href="${esc(curriculum.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(t('courses.officialSource'))}</a>
          ${curriculum.retrievedAt ? ` · ${esc(t('courses.lastChecked', { date: date(curriculum.retrievedAt) }))}` : ''}
        </p>
        ${observation ? `<details class="academic-detail-observations">
          <summary class="cursor-pointer font-medium">${esc(t('courses.timetableObservation'))} · ${esc(date(observation.retrievedAt))}</summary>
          <p class="${cls.muted} mt-2">${esc(t('courses.observationNote'))}</p>
          <ul class="my-2 space-y-1">${observation.sections.map((section) => `<li>
            <bdi dir="ltr">${esc(section.sectionId)}</bdi> · ${esc(t('academic.' + section.type))} ·
            ${esc(t('academic.semester', { semester: number(section.semester) }))} ·
            ${section.meetings.map((meeting) => `${esc(t('academic.day.' + meeting.day))} <bdi dir="ltr">${esc(meeting.start)}–${esc(meeting.end)}</bdi>`).join(' · ')}
          </li>`).join('')}</ul>
          <a class="underline" href="${esc(observation.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(t('courses.timetableSource'))}</a>
        </details>` : ''}
        <section class="academic-detail-section">
        <h3>${esc(t('courses.groups'))}${groups.length ? ` <span>(${esc(t('academic.demoData'))})</span>` : ''}</h3>
        <p class="${cls.muted}">${esc(t('courses.noOfficialGroups'))}</p>
        ${groups.length ? `<ul class="academic-detail-groups">
          ${groups.map((group) => {
            const times = group.meetings.map((meeting) => SWBOT.schedule.display.meeting(meeting, true)).join(' · ') ||
              t('academic.noScheduledMeetings');
            const lecturer = group.missingLecturer ? t('courses.missingLecturer') : group.lecturer;
            return `<li>
              <span class="font-medium">${esc(SWBOT.schedule.display.group(group.id))}</span> · ${esc(t('courses.lecturer'))}: <bdi>${esc(lecturer)}</bdi><br />
              <span class="text-slate-600">${esc(times)}</span>
            </li>`;
          }).join('')}
        </ul>` : ''}
        </section>`;
      SWBOT.courses.CourseList.bindSelectionActions(root);
    },
  };
})();
