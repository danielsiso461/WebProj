window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = { cls: SWBOT.ui.cls, esc: SWBOT.ui.esc };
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

  function colorFor(code) {
    let h = 0;
    for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return PALETTE[h % PALETTE.length];
  }

  function grid(meetings, conflictSet) {
    const days = SWBOT.api.DAYS;
    const height = (LAST - FIRST) * HOUR_PX;
    const hourLabels = Array.from({ length: LAST - FIRST }, (_, i) => FIRST + i)
      .map((h) => `<div class="absolute right-0 -translate-y-2 pr-2 text-xs text-slate-400" style="top:${(h - FIRST) * HOUR_PX}px">${h}:00</div>`)
      .join('');
    const blocks = meetings
      .map((m) => {
        const bad = conflictSet.has(m);
        const top = (m.start - FIRST) * HOUR_PX + 2;
        const h = (m.end - m.start) * HOUR_PX - 4;
        return `<div class="absolute overflow-hidden rounded-md border-s-4 p-1 text-xs shadow-sm ${bad ? 'border-rose-600 bg-rose-100 text-rose-900' : colorFor(m.code)}"
            style="top:${top}px;height:${h}px;right:${m.day * 20}%;width:20%" title="${esc(m.name)} · ${esc(m.type)}">
          <div class="font-bold leading-tight">${esc(m.name)}</div>
          <div>${esc(m.type)} · קבוצה ${esc(m.groupId)}</div>
        </div>`;
      })
      .join('');
    return `
      <div class="overflow-x-auto">
        <div class="min-w-[640px]">
          <div class="mb-1 grid grid-cols-5 text-center text-sm font-bold text-slate-700" style="margin-right:${GUTTER_PX}px">
            ${days.map((d) => `<div>יום ${d}</div>`).join('')}
          </div>
          <div class="relative rounded-lg border border-slate-200 bg-white" style="height:${height}px">
            ${hourLabels}
            <div class="absolute bottom-0 top-0" style="right:${GUTTER_PX}px;left:0">
              ${Array.from({ length: LAST - FIRST }, (_, i) => `<div class="absolute inset-x-0 border-t border-slate-100" style="top:${i * HOUR_PX}px"></div>`).join('')}
              ${blocks}
            </div>
          </div>
        </div>
      </div>`;
  }

  SWBOT.schedule = SWBOT.schedule || {};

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

      const banner = pairs.length
        ? `<div role="alert" class="rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800">
             נמצאו ${pairs.length} התנגשויות: ${pairs
               .map(([a, b]) => `${esc(a.name)} ו-${esc(b.name)} (יום ${SWBOT.api.DAYS[a.day]} ${a.start}:00)`)
               .join('; ')}
           </div>`
        : `<div class="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800">אין התנגשויות במערכת</div>`;

      root.innerHTML = `
        <h1 class="${cls.h1}">מערכת שעות שבועית</h1>
        <div class="space-y-4">
          ${banner}
          <div class="${cls.card}">
            ${meetings.length ? grid(meetings, conflictSet) : `<p class="${cls.muted} py-16 text-center">בחר קורסים מדף הקורסים או מהצ׳אט כדי להציג את המערכת</p>`}
            <p class="mt-3 text-sm text-slate-600">שעות שבועיות לפי יום: ${SWBOT.api.DAYS.map((d, i) => `${d} ${hours[i]}`).join(' · ')}</p>
          </div>
          <div class="grid gap-6 md:grid-cols-2">
            <section id="sb-groups" class="${cls.card}"></section>
            <section id="sb-export" class="${cls.card}"></section>
          </div>
        </div>`;
      SWBOT.schedule.CourseGroupSelector.render(root.querySelector('#sb-groups'));
      SWBOT.schedule.SchedulePDFExport.render(root.querySelector('#sb-export'));
    },
  };
})();
