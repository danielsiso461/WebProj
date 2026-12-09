window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, courseName, number } = SWBOT.i18n;
  const FIRST = 8;
  const LAST = 20;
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
  const groupName = (id) => t('academic.group', { group: number(id) });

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
    const days = SWBOT.api.DAYS;
    const columnWidth = 100 / days.length;
    const height = (LAST - FIRST) * HOUR_PX;
    const hourLabels = Array.from({ length: LAST - FIRST }, (_, i) => FIRST + i)
      .map((hour) => `<div class="absolute start-0 -translate-y-2 ps-2 text-xs text-slate-500" style="top:${(hour - FIRST) * HOUR_PX}px"><bdi dir="ltr">${clock(hour)}</bdi></div>`)
      .join('');
    const blocks = meetings.map((meeting) => {
      const top = (meeting.start - FIRST) * HOUR_PX + 2;
      const blockHeight = (meeting.end - meeting.start) * HOUR_PX - 4;
      const name = courseName(meeting);
      const type = typeName(meeting);
      return `<div class="absolute overflow-auto rounded-md border-s-4 p-1 text-xs shadow-sm ${cardColor(meeting, conflictSet)}"
          style="top:${top}px;height:${blockHeight}px;inset-inline-start:${meeting.day * columnWidth}%;width:${columnWidth}%" title="${esc(name)} · ${esc(type)}">
        <div class="font-bold leading-tight" dir="auto">${esc(name)}</div>
        <div>${esc(type)} · ${esc(groupName(meeting.groupId))}</div>
      </div>`;
    }).join('');
    return `
      <div class="hidden overflow-x-auto md:block print:hidden">
        <div class="min-w-[640px]">
          <div class="mb-1 grid grid-cols-5 text-center text-sm font-bold text-slate-700" style="margin-inline-start:${GUTTER_PX}px">
            ${days.map((_, index) => `<div>${esc(dayName(index))}</div>`).join('')}
          </div>
          <div class="relative rounded-lg border border-slate-200 bg-white" style="height:${height}px">
            ${hourLabels}
            <div class="absolute bottom-0 top-0" style="inset-inline-start:${GUTTER_PX}px;inset-inline-end:0">
              ${Array.from({ length: LAST - FIRST }, (_, i) => `<div class="absolute inset-x-0 border-t border-slate-100" style="top:${i * HOUR_PX}px"></div>`).join('')}
              ${blocks}
            </div>
          </div>
        </div>
      </div>`;
  }

  function agenda(meetings, conflictSet) {
    return `<div class="space-y-3 md:hidden print:block">
      ${SWBOT.api.DAYS.map((_, index) => {
        const forDay = meetings.filter((meeting) => meeting.day === index).sort((a, b) => a.start - b.start);
        if (!forDay.length) return '';
        return `<section class="print:break-inside-avoid">
          <h2 class="mb-1 text-sm font-bold">${esc(dayName(index))}</h2>
          <ul class="space-y-1">
            ${forDay.map((meeting) => `<li class="rounded-md border-s-4 p-2 text-sm ${cardColor(meeting, conflictSet)}">
              <strong class="block" dir="auto">${esc(courseName(meeting))}</strong>
              <span><bdi dir="ltr">${timeRange(meeting)}</bdi> · ${esc(typeName(meeting))} · ${esc(groupName(meeting.groupId))}</span>
            </li>`).join('')}
          </ul>
        </section>`;
      }).join('')}
    </div>`;
  }

  SWBOT.schedule.rules = {
    setPick(code, on) {
      SWBOT.cache.update((s) => {
        if (on) s.picks[code] = s.picks[code] || '1';
        else delete s.picks[code];
      });
    },
    setGroup(code, groupId) {
      SWBOT.cache.update((s) => {
        s.picks[code] = groupId;
      });
    },
    meetings(picks) {
      const out = [];
      for (const [code, groupId] of Object.entries(picks)) {
        const course = SWBOT.api.course(code);
        const groups = SWBOT.api.groups(code);
        const group = groups.find((g) => g.id === groupId) || groups[0];
        if (!course || !group) continue;
        group.meetings.forEach((m) => out.push({ ...m, code, name: course.name, groupId: group.id }));
      }
      return out;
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
      return SWBOT.api.DAYS.map((_, d) =>
        meetings.filter((m) => m.day === d).reduce((sum, m) => sum + (m.end - m.start), 0),
      );
    },
  };

  SWBOT.schedule.ScheduleBuilder = {
    render(root) {
      const picks = SWBOT.cache.get().picks;
      const meetings = SWBOT.schedule.rules.meetings(picks);
      const pairs = SWBOT.schedule.rules.conflicts(meetings);
      const conflictSet = new Set(pairs.flat());
      const hours = SWBOT.schedule.rules.weeklyHours(meetings);
      const credits = Object.keys(picks).reduce((sum, code) => sum + (SWBOT.api.course(code)?.credits || 0), 0);

      const banner = pairs.length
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
              ? `<p class="${cls.muted} mb-3">${esc(t('academic.demoData'))}</p>${grid(meetings, conflictSet)}${agenda(meetings, conflictSet)}`
              : `<p class="${cls.muted} py-16 text-center">${esc(t('schedule.empty'))}</p>`}
            <p class="mt-3 text-sm text-slate-600">${esc(t('schedule.hoursByDay'))}: ${hours.map((value, index) =>
              esc(t('schedule.dailyHours', { day: dayName(index), hours: number(value) })),
            ).join(' · ')}</p>
            <p class="mt-1 text-sm text-slate-600">${esc(t('schedule.selectedCredits', { credits: number(credits) }))}</p>
          </div>
          <div class="grid gap-6 md:grid-cols-2 print:hidden">
            <section id="sb-groups" class="${cls.card} min-w-0"></section>
            <section id="sb-export" class="${cls.card}"></section>
          </div>
        </div>`;
      SWBOT.schedule.CourseGroupSelector.render(root.querySelector('#sb-groups'));
      SWBOT.schedule.SchedulePDFExport.render(root.querySelector('#sb-export'));
    },
  };
})();
