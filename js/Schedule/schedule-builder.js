window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, courseName, number } = SWBOT.i18n;
  const DAYS = [0, 1, 2, 3, 4, 5, 6];
  const TYPES = ['lecture', 'tutorial', 'lab'];
  const HOUR_PX = 48;
  const GUTTER_PX = 56;
  const PALETTE = [
    'bg-indigo-100 border-indigo-500 text-indigo-900',
    'bg-emerald-100 border-emerald-500 text-emerald-900',
    'bg-amber-100 border-amber-500 text-amber-900',
    'bg-sky-100 border-sky-500 text-sky-900',
    'bg-violet-100 border-violet-500 text-violet-900',
    'bg-teal-100 border-teal-500 text-teal-900',
  ];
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

  function colorFor(code) {
    let hash = 0;
    for (const char of code) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    return PALETTE[hash % PALETTE.length];
  }

  function cardColor(meeting, conflictSet) {
    return conflictSet.has(meeting)
      ? 'border-rose-600 bg-rose-100 text-rose-900'
      : colorFor(meeting.code);
  }

  function grid(meetings, conflictSet) {
    const days = DAYS.filter((day) => day < 5 || meetings.some((meeting) => meeting.day === day));
    const columnWidth = 100 / days.length;
    const first = Math.min(8, ...meetings.map(({ start }) => Math.floor(start)));
    const last = Math.max(20, ...meetings.map(({ end }) => Math.ceil(end)));
    const height = (last - first) * HOUR_PX;
    const hourLabels = Array.from({ length: last - first }, (_, i) => first + i)
      .map((hour) => `<div class="absolute start-0 -translate-y-2 ps-2 text-xs text-slate-500" style="top:${(hour - first) * HOUR_PX}px"><bdi dir="ltr">${clock(hour)}</bdi></div>`)
      .join('');
    const blocks = meetings.map((meeting) => {
      const top = (meeting.start - first) * HOUR_PX + 2;
      const blockHeight = Math.max(12, (meeting.end - meeting.start) * HOUR_PX - 4);
      const name = courseName(meeting);
      const type = typeName(meeting);
      return `<div class="absolute overflow-auto rounded-md border-s-4 p-1 text-xs shadow-sm ${cardColor(meeting, conflictSet)}"
          style="top:${top}px;height:${blockHeight}px;inset-inline-start:${days.indexOf(meeting.day) * columnWidth}%;width:${columnWidth}%" title="${esc(name)} · ${esc(type)}">
        <div class="font-bold leading-tight" dir="auto">${esc(name)}</div>
        <div>${esc(type)} · ${esc(meetingLabel(meeting))}</div>
      </div>`;
    }).join('');
    return `
      <div class="hidden overflow-x-auto md:block print:hidden">
        <div class="min-w-[640px]">
          <div class="mb-1 grid text-center text-sm font-bold text-slate-700" style="grid-template-columns:repeat(${days.length}, minmax(0, 1fr));margin-inline-start:${GUTTER_PX}px">
            ${days.map((day) => `<div>${esc(dayName(day))}</div>`).join('')}
          </div>
          <div class="relative rounded-lg border border-slate-200 bg-white" style="height:${height}px">
            ${hourLabels}
            <div class="absolute bottom-0 top-0" style="inset-inline-start:${GUTTER_PX}px;inset-inline-end:0">
              ${Array.from({ length: last - first }, (_, i) => `<div class="absolute inset-x-0 border-t border-slate-100" style="top:${i * HOUR_PX}px"></div>`).join('')}
              ${blocks}
            </div>
          </div>
        </div>
      </div>`;
  }

  function agenda(meetings, conflictSet) {
    return `<div class="space-y-3 md:hidden print:block">
      ${DAYS.map((index) => {
        const forDay = meetings.filter((meeting) => meeting.day === index).sort((a, b) => a.start - b.start);
        if (!forDay.length) return '';
        return `<section class="print:break-inside-avoid">
          <h2 class="mb-1 text-sm font-bold">${esc(dayName(index))}</h2>
          <ul class="space-y-1">
            ${forDay.map((meeting) => `<li class="rounded-md border-s-4 p-2 text-sm ${cardColor(meeting, conflictSet)}">
              <strong class="block" dir="auto">${esc(courseName(meeting))}</strong>
              <span><bdi dir="ltr">${timeRange(meeting)}</bdi> · ${esc(typeName(meeting))} · ${esc(meetingLabel(meeting))}</span>
            </li>`).join('')}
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
      const hours = SWBOT.schedule.rules.weeklyHours(meetings);
      const availableCredits = Object.entries(picks).map(([code, selection]) => {
        const curriculum = SWBOT.api.curriculum?.(code, ...groupScope(selection));
        if (curriculum) return curriculum.credits;
        return selection.curriculumScope ? null : SWBOT.api.course(code)?.credits;
      });
      const credits = availableCredits.filter(Number.isFinite).reduce((sum, value) => sum + value, 0);

      const banner = !meetings.length ? '' : pairs.length
        ? `<div role="alert" class="rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800">
             ${esc(t('schedule.conflicts', { count: number(pairs.length) }))}
             <ul class="mt-1 list-inside list-disc">
               ${pairs.map(([a, b]) => `<li>${esc(t('schedule.conflict', {
                 first: courseName(a), second: courseName(b), day: dayName(a.day), time: clock(Math.max(a.start, b.start)),
               }))}</li>`).join('')}
             </ul>
           </div>`
        : `<div class="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800">${esc(t('schedule.noConflicts'))}</div>`;

      root.innerHTML = `
        <h1 class="${cls.h1}">${esc(t('schedule.title'))}</h1>
        <div class="space-y-4">
          ${banner}
          <div class="${cls.card} min-w-0">
            ${meetings.length
              ? `${grid(meetings, conflictSet)}${agenda(meetings, conflictSet)}`
              : `<p class="${cls.muted} py-16 text-center">${esc(t('schedule.empty'))}</p>`}
            <p class="mt-3 text-sm text-slate-600">${esc(t('schedule.hoursByDay'))}: ${hours.flatMap((value, index) =>
              value || index < 5 ? [esc(t('schedule.dailyHours', { day: dayName(index), hours: number(value, { maximumFractionDigits: 2 }) }))] : [],
            ).join(' · ')}</p>
            <p class="mt-1 text-sm text-slate-600">${esc(t('schedule.selectedCredits', { credits: number(credits) }))}</p>
            ${availableCredits.some((value) => !Number.isFinite(value)) ? `<p class="${cls.muted}">${esc(t('schedule.unknownCredits'))}</p>` : ''}
          </div>
          <div class="grid gap-6 md:grid-cols-2 print:hidden">
            <section class="${cls.card} min-w-0 space-y-4">
              <div id="sb-picker"></div>
              <div id="sb-groups"></div>
            </section>
            <section id="sb-export" class="${cls.card}"></section>
          </div>
        </div>`;
      SWBOT.courses.CourseList.renderPicker(root.querySelector('#sb-picker'), 'schedule');
      SWBOT.schedule.CourseGroupSelector.render(root.querySelector('#sb-groups'));
      SWBOT.schedule.SchedulePDFExport.render(root.querySelector('#sb-export'));
    },
  };
})();
