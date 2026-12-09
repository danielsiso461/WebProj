window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, courseName, number } = SWBOT.i18n;
  const DAYS = [0, 1, 2, 3, 4, 5, 6];
  const TYPES = ['lecture', 'tutorial', 'lab'];
  const HOUR_PX = 48;
  const PALETTE = ['sage', 'blue', 'sand', 'lilac', 'aqua', 'clay'];
  const legacyTypes = { הרצאה: 'lecture', תרגול: 'tutorial', מעבדה: 'lab' };
  const dayName = (index) => t('academic.day.' + index);
  const groupName = (id) => t('academic.group', { group: /^\d+$/.test(id) ? number(id) : id });

  function clock(hour) {
    const minutes = Math.round(hour * 60);
    return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
  }

  function timeRange(meeting) {
    return `${clock(meeting.start)}–${clock(meeting.end)}`;
  }

  function typeName(meeting) {
    const type = meeting.typeId || legacyTypes[meeting.type];
    return type ? t('academic.' + type) : meeting.type;
  }

  function localizedMeeting(meeting, withType) {
    return t(withType ? 'academic.meetingWithType' : 'academic.meeting', {
      day: dayName(meeting.day),
      time: timeRange(meeting),
      type: typeName(meeting),
    });
  }

  SWBOT.schedule = SWBOT.schedule || {};
  SWBOT.schedule.display = { group: groupName, meeting: localizedMeeting };

  function meetingLabel(meeting) {
    if (meeting.verificationStatus === 'manual') return t('schedule.manual');
    if (meeting.verificationStatus === 'demonstration') {
      return `${groupName(meeting.groupId)} · ${t('academic.demoData')}`;
    }
    return groupName(meeting.groupId);
  }

  function sessionClass(meeting, conflictSet, colors) {
    const type = meeting.typeId || legacyTypes[meeting.type];
    return `schedule-session schedule-session--${colors.get(meeting.code)}${TYPES.includes(type) ? ` schedule-session--${type}` : ''}${conflictSet.has(meeting) ? ' is-conflicting' : ''}`;
  }

  // Assign adjacent display lanes to overlapping entries without changing the timetable.
  function dayLanes(meetings) {
    const lanes = [];
    const ends = [];
    const segments = [];
    for (const meeting of meetings.toSorted((a, b) => a.start - b.start || a.end - b.end)) {
      if (ends.every((end) => end <= meeting.start)) {
        if (lanes.length) segments.push({ entries: lanes.splice(0), width: ends.length });
        ends.length = 0;
      }
      const available = ends.findIndex((end) => end <= meeting.start);
      const lane = available === -1 ? ends.length : available;
      ends[lane] = meeting.end;
      lanes.push({ meeting, lane });
    }
    if (lanes.length) segments.push({ entries: lanes, width: ends.length });
    return segments;
  }

  function sessionDetails(meeting, conflictSet) {
    return `
      <strong class="schedule-session-name"><bdi>${esc(courseName(meeting))}</bdi></strong>
      <p class="schedule-session-time"><bdi dir="ltr">${timeRange(meeting)}</bdi>${conflictSet.has(meeting) ? `
        <span class="schedule-conflict-label">${esc(t('schedule.conflictLabel'))}</span>` : ''}</p>
      <p class="schedule-session-meta">${esc(typeName(meeting))} · ${esc(meetingLabel(meeting))}</p>`;
  }

  function grid(meetings, conflictSet, colors) {
    const days = DAYS.filter((day) => day < 5 || meetings.some((meeting) => meeting.day === day));
    const first = Math.min(8, ...meetings.map(({ start }) => Math.floor(start)));
    const last = Math.max(20, ...meetings.map(({ end }) => Math.ceil(end)));
    const height = (last - first) * HOUR_PX;
    const hourLabels = Array.from({ length: last - first }, (_, i) => first + i)
      .map((hour) => `<div class="schedule-hour" style="top:${(hour - first) * HOUR_PX}px"><bdi dir="ltr">${clock(hour)}</bdi></div>`)
      .join('');

    return `
      <div class="schedule-grid-scroll" tabindex="0" role="region" aria-label="${esc(t('schedule.title'))}">
        <div class="schedule-grid" style="--schedule-days:${days.length};--schedule-hour:${HOUR_PX}px">
          <div class="schedule-grid-heading">
            ${days.map((day) => `<div>${esc(dayName(day))}</div>`).join('')}
          </div>
          <div class="schedule-grid-body" style="height:${height}px">
            <div class="schedule-hour-axis">${hourLabels}</div>
            ${days.map((day) => `<div class="schedule-grid-day" role="group" aria-label="${esc(dayName(day))}">
              ${dayLanes(meetings.filter((meeting) => meeting.day === day)).flatMap(({ entries, width }) => entries.map(({ meeting, lane }) => {
                const top = (meeting.start - first) * HOUR_PX + 2;
                const blockHeight = Math.max(12, (meeting.end - meeting.start) * HOUR_PX - 4);
                const name = esc(courseName(meeting));
                const type = esc(typeName(meeting));
                const time = timeRange(meeting);
                const group = esc(meetingLabel(meeting));
                const conflict = conflictSet.has(meeting) ? esc(t('schedule.conflictLabel')) : '';
                const label = [name, time, type, group, conflict].filter(Boolean).join(' · ');
                return `<details class="${sessionClass(meeting, conflictSet, colors)}"
                    style="top:${top}px;--session-height:${blockHeight}px;inset-inline-start:calc(${lane * 100 / width}% + 2px);width:calc(${100 / width}% - 4px)">
                  <summary aria-label="${label}" title="${label}">
                    <span class="schedule-grid-session-name">
                      ${conflict ? '<span class="schedule-conflict-mark" aria-hidden="true">!</span>' : ''}
                      <strong><bdi>${name}</bdi></strong>
                    </span>
                    <span class="schedule-grid-session-time"><bdi dir="ltr">${time}</bdi></span>
                    <span class="schedule-grid-session-type">${type}</span>
                  </summary>
                  <div class="schedule-grid-session-details">
                    <p class="schedule-session-name"><bdi>${name}</bdi></p>
                    <p>${type} · ${group}</p>
                    ${conflict ? `<p class="schedule-conflict-label">${conflict}</p>` : ''}
                  </div>
                </details>`;
              })).join('')}
            </div>`).join('')}
          </div>
        </div>
      </div>`;
  }

  function agenda(meetings, conflictSet, colors) {
    return `<div class="schedule-agenda">
      ${DAYS.map((index) => {
        const forDay = meetings.filter((meeting) => meeting.day === index).sort((a, b) => a.start - b.start);
        if (!forDay.length) return '';
        return `<section>
          <h2>${esc(dayName(index))}</h2>
          <ul>
            ${forDay.map((meeting) => `<li class="${sessionClass(meeting, conflictSet, colors)}">${sessionDetails(meeting, conflictSet)}</li>`).join('')}
          </ul>
        </section>`;
      }).join('')}
    </div>`;
  }

  function groupType(group) {
    const types = [...new Set(group.meetings.map((meeting) => meeting.typeId))];
    return types.length === 1 && TYPES.includes(types[0]) ? types[0] : 'bundle';
  }

  function timeFromInput(value) {
    if (!/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(value)) return null;
    const [hours, minutes] = value.split(':').map(Number);
    return hours + minutes / 60;
  }

  function groupScope(selection) {
    return [selection?.curriculumScope?.department ?? SWBOT.cache.get().user?.department, selection?.curriculumScope?.academicYear];
  }

  function groupsFor(code, selection) {
    return SWBOT.api.groups(code, ...groupScope(selection));
  }

  SWBOT.schedule.rules = {
    days: DAYS,
    types: TYPES,
    groupType,
    groupsFor,
    setPick(code, on, curriculum) {
      if (on && !SWBOT.api.course(code)) return false;
      SWBOT.cache.update(({ scheduleCourses }) => {
        if (!on) delete scheduleCourses[code];
        else scheduleCourses[code] ??= {
          groupIds: [],
          manualMeetings: [],
          curriculumScope: curriculum?.department ? { department: curriculum.department, academicYear: curriculum.academicYear } : null,
        };
      });
      return true;
    },
    clear() {
      SWBOT.cache.update((state) => { state.scheduleCourses = {}; });
    },
    setGroup(code, type, groupId) {
      const selection = SWBOT.cache.get().scheduleCourses[code];
      if (!selection) return false;
      const groups = groupsFor(code, selection);
      if (groupId && !groups.some((group) => group.id === groupId && groupType(group) === type)) return false;
      const removeTypes = !groupId ? [type] : type === 'bundle' ? ['bundle', ...TYPES] : [type, 'bundle'];
      const ids = groups.filter((group) => selection.groupIds.includes(group.id) && !removeTypes.includes(groupType(group)))
        .map((group) => group.id);
      if (groupId) ids.push(groupId);
      SWBOT.cache.update(() => { selection.groupIds = ids; });
      return true;
    },
    addManual(code, { day, typeId, start, end }) {
      const selection = SWBOT.cache.get().scheduleCourses[code];
      start = timeFromInput(start);
      end = timeFromInput(end);
      if (!selection || !DAYS.includes(day) || !TYPES.includes(typeId) || start === null || end === null || start >= end) return false;
      const id = `${day}-${typeId}-${start}-${end}`;
      if (!selection.manualMeetings.some((meeting) => meeting.id === id)) {
        SWBOT.cache.update(() => {
          selection.manualMeetings.push({ id, day, typeId, start, end });
        });
      }
      return true;
    },
    removeManual(code, id) {
      const selection = SWBOT.cache.get().scheduleCourses[code];
      if (selection) SWBOT.cache.update(() => {
        selection.manualMeetings = selection.manualMeetings.filter((meeting) => meeting.id !== id);
      });
    },
    meetings(picks) {
      const result = [];
      for (const [code, selection] of Object.entries(picks)) {
        const { groupIds, manualMeetings } = selection;
        const course = SWBOT.api.course(code);
        if (!course) continue;
        for (const group of groupsFor(code, selection)) {
          if (!groupIds.includes(group.id)) continue;
          for (const meeting of group.meetings) {
            result.push({ ...meeting, code, name: course.name, groupId: group.id, verificationStatus: group.verificationStatus || 'demonstration' });
          }
        }
        for (const meeting of manualMeetings) {
          result.push({ ...meeting, code, name: course.name, verificationStatus: 'manual' });
        }
      }
      return result;
    },
    conflicts(meetings) {
      const pairs = [];
      for (let i = 0; i < meetings.length; i++) {
        for (let j = i + 1; j < meetings.length; j++) {
          const a = meetings[i];
          const b = meetings[j];
          if (a.day === b.day && a.start < b.end && b.start < a.end) pairs.push([a, b]);
        }
      }
      return pairs;
    },
    weeklyHours(meetings) {
      return DAYS.map((d) =>
        meetings.filter((m) => m.day === d).reduce((sum, m) => sum + (m.end - m.start), 0),
      );
    },
  };

  SWBOT.schedule.ScheduleBuilder = {
    render(root) {
      const picks = SWBOT.cache.get().scheduleCourses;
      const meetings = SWBOT.schedule.rules.meetings(picks);
      const pairs = SWBOT.schedule.rules.conflicts(meetings);
      const conflictSet = new Set(pairs.flat());
      const codes = [...new Set(meetings.map(({ code }) => code))];
      const colors = new Map(codes.map((code, index) => [code, PALETTE[index % PALETTE.length]]));
      const hours = SWBOT.schedule.rules.weeklyHours(meetings);
      const availableCredits = Object.entries(picks).map(([code, selection]) => {
        const curriculum = SWBOT.api.curriculum?.(code, ...groupScope(selection));
        if (curriculum) return curriculum.credits;
        return selection.curriculumScope ? null : SWBOT.api.course(code)?.credits;
      });
      const credits = availableCredits.filter(Number.isFinite).reduce((sum, value) => sum + value, 0);

      const banner = !meetings.length ? '' : pairs.length
        ? `<div role="alert" class="schedule-status is-warning">
             <strong>${esc(t('schedule.conflicts', { count: number(pairs.length) }))}</strong>
             <ul>
               ${pairs.map(([a, b]) => `<li>${esc(t('schedule.conflict', {
                 first: courseName(a), second: courseName(b), day: dayName(a.day), time: clock(Math.max(a.start, b.start)),
               }))}</li>`).join('')}
             </ul>
           </div>`
        : `<div class="schedule-status">${esc(t('schedule.noConflicts'))}</div>`;

      root.innerHTML = `
        <div class="academic-schedule">
          <div class="schedule-page-heading">
            <h1 class="${cls.h1}">${esc(t('schedule.title'))}</h1>
            <div id="sb-export" class="schedule-export"></div>
          </div>
          ${banner}
          <div class="schedule-calendar">
            ${meetings.length
              ? `${grid(meetings, conflictSet, colors)}${agenda(meetings, conflictSet, colors)}`
              : `<p class="academic-empty">${esc(t('schedule.empty'))}</p>`}
            <div class="schedule-totals">
              <p class="schedule-totals-credits">${esc(t('schedule.selectedCredits', { credits: number(credits) }))}</p>
              ${availableCredits.some((value) => !Number.isFinite(value)) ? `<p class="${cls.muted}">${esc(t('schedule.unknownCredits'))}</p>` : ''}
              ${meetings.length ? `<p class="${cls.muted}">${esc(t('schedule.hoursByDay'))}</p>
                <ul class="schedule-day-hours">${hours.flatMap((value, index) =>
                  value || index < 5 ? [`<li>${esc(t('schedule.dailyHours', { day: dayName(index), hours: number(value, { maximumFractionDigits: 2 }) }))}</li>`] : [],
                ).join('')}</ul>` : ''}
            </div>
          </div>
          <div class="schedule-controls">
            <section class="schedule-pick" aria-labelledby="schedule-pick-title">
              <h2 id="schedule-pick-title" class="${cls.h2}">${esc(t('courses.pickCourse'))}</h2>
              <div id="sb-picker"></div>
            </section>
            <section id="sb-groups" class="schedule-groups"></section>
          </div>
        </div>`;
      SWBOT.courses.CourseList.renderPicker(root.querySelector('#sb-picker'), 'schedule');
      SWBOT.schedule.CourseGroupSelector.render(root.querySelector('#sb-groups'));
      SWBOT.schedule.SchedulePDFExport.render(root.querySelector('#sb-export'));
    },
  };
})();
