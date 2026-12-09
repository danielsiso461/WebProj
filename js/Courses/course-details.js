window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.courses = SWBOT.courses || {};

  SWBOT.courses.CourseDetails = {
    render(root, code) {
      const course = code && SWBOT.api.course(code);
      if (!course) {
        root.innerHTML = `<p class="${cls.muted}">בחר קורס מהרשימה כדי לראות את הפרטים</p>`;
        return;
      }
      const picked = code in SWBOT.cache.get().picks;
      const groups = SWBOT.api.groups(code);
      const hours = [
        course.lecture && `הרצאה ${course.lecture}`,
        course.tutorial && `תרגול ${course.tutorial}`,
        course.lab && `מעבדה ${course.lab}`,
      ].filter(Boolean).join(' · ') || 'ללא שעות מפגש';
      root.innerHTML = `
        <h2 class="${cls.h2}">${esc(course.name)}</h2>
        <dl class="mb-4 grid grid-cols-2 gap-3 text-sm">
          <div><dt class="text-slate-500">קוד</dt><dd class="font-medium">${esc(course.code)}</dd></div>
          <div><dt class="text-slate-500">סמסטר</dt><dd class="font-medium">${course.semester}</dd></div>
          <div><dt class="text-slate-500">סוג</dt><dd class="font-medium">${course.elective ? 'בחירה' : 'חובה'}</dd></div>
          <div><dt class="text-slate-500">נקודות זכות</dt><dd class="font-medium">${course.credits}</dd></div>
          <div class="col-span-2"><dt class="text-slate-500">שעות שבועיות</dt><dd class="font-medium">${hours}</dd></div>
        </dl>
        <h3 class="mb-2 text-sm font-bold">קבוצות <span class="font-normal text-slate-400">(נתוני הדגמה)</span></h3>
        <ul class="mb-4 space-y-2 text-sm">
          ${groups
            .map((g) => {
              const times = g.meetings.length
                ? g.meetings.map((m) => `${SWBOT.api.DAYS[m.day]} ${m.start}:00–${m.end}:00 (${m.type})`).join(', ')
                : 'ללא מפגשים מתוזמנים';
              return `<li class="rounded-lg bg-slate-50 p-2"><span class="font-medium">קבוצה ${g.id}</span> · ${esc(g.lecturer)}<br /><span class="text-slate-600">${times}</span></li>`;
            })
            .join('')}
        </ul>
        <button id="cd-toggle" class="${picked ? cls.btnGhost : cls.btn} w-full">${picked ? 'הסר מהמערכת' : 'הוסף למערכת'}</button>`;
      root.querySelector('#cd-toggle').onclick = () => SWBOT.schedule.rules.setPick(code, !picked);
    },
  };
})();
