window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = { cls: SWBOT.ui.cls, esc: SWBOT.ui.esc };
  SWBOT.schedule = SWBOT.schedule || {};

  SWBOT.schedule.CourseGroupSelector = {
    render(root) {
      const picks = SWBOT.cache.get().picks;
      const codes = Object.keys(picks);
      if (!codes.length) {
        root.innerHTML = `<h2 class="${cls.h2}">בחירת קבוצות</h2><p class="${cls.muted}">אין קורסים נבחרים</p>`;
        return;
      }
      root.innerHTML = `
        <h2 class="${cls.h2}">בחירת קבוצות</h2>
        <ul class="space-y-3">
          ${codes
            .map((code) => {
              const course = SWBOT.api.course(code);
              const groups = SWBOT.api.groups(code);
              const options = groups
                .map((g) => {
                  const times = g.meetings.map((m) => `${SWBOT.api.DAYS[m.day]} ${m.start}:00–${m.end}:00`).join(', ') || 'ללא מפגשים';
                  return `<option value="${esc(g.id)}" ${g.id === picks[code] ? 'selected' : ''}>קבוצה ${g.id} · ${times}</option>`;
                })
                .join('');
              return `
                <li class="rounded-lg bg-slate-50 p-3">
                  <div class="mb-1 flex items-center justify-between gap-2">
                    <span class="text-sm font-medium">${esc(course.name)}</span>
                    <button data-remove="${esc(code)}" class="text-xs text-rose-600 hover:underline">הסר</button>
                  </div>
                  <select data-group="${esc(code)}" aria-label="בחירת קבוצה ל${esc(course.name)}" class="${cls.input}">${options}</select>
                </li>`;
            })
            .join('')}
        </ul>`;
      root.querySelectorAll('[data-group]').forEach((sel) => {
        sel.onchange = () => SWBOT.schedule.rules.setGroup(sel.dataset.group, sel.value);
      });
      root.querySelectorAll('[data-remove]').forEach((b) => {
        b.onclick = () => SWBOT.schedule.rules.setPick(b.dataset.remove, false);
      });
    },
  };
})();
