window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.courses = SWBOT.courses || {};

  let selected = null;

  function drawList(root) {
    SWBOT.courses.CourseList.render(root.querySelector('#cp-list'), selected, (code) => {
      selected = code;
      draw(root);
    });
  }

  function draw(root) {
    drawList(root);
    SWBOT.courses.CourseDetails.render(root.querySelector('#cp-details'), selected);
  }

  SWBOT.courses.CourseList = {
    renderPage(root) {
      root.innerHTML = `
        <h1 class="${cls.h1}">קורסים · הנדסת תוכנה</h1>
        <div class="grid gap-6 lg:grid-cols-5">
          <section class="space-y-3 lg:col-span-3">
            <div id="cp-search"></div>
            <div id="cp-list" class="${cls.card} px-4 py-2"></div>
          </section>
          <aside id="cp-details" class="${cls.card} lg:col-span-2 lg:sticky lg:top-20 lg:self-start"></aside>
        </div>`;
      SWBOT.courses.CourseSearch.render(root.querySelector('#cp-search'), () => drawList(root));
      draw(root);
    },

    render(root, selectedCode, onSelect) {
      const list = SWBOT.courses.CourseSearch.filtered();
      const picks = SWBOT.cache.get().picks;
      if (!list.length) {
        root.innerHTML = `<p class="${cls.muted} py-6 text-center">לא נמצאו קורסים לפי הסינון</p>`;
        return;
      }
      root.innerHTML = `
        <ul class="divide-y divide-slate-100">
          ${list
            .map((c) => {
              const picked = c.code in picks;
              return `
            <li class="flex items-center justify-between gap-3 py-3 ${c.code === selectedCode ? 'bg-indigo-50' : ''}">
              <button data-details="${esc(c.code)}" class="text-start">
                <span class="block font-medium">${esc(c.name)}</span>
                <span class="block text-xs text-slate-500">${esc(c.code)} · סמסטר ${c.semester} · ${c.elective ? 'בחירה' : 'חובה'} · ${c.credits} נק״ז</span>
              </button>
              <button data-pick="${esc(c.code)}" aria-pressed="${picked}"
                class="shrink-0 rounded-lg px-3 py-1 text-xs font-medium ${picked ? 'bg-rose-50 text-rose-700 hover:bg-rose-100' : 'bg-indigo-600 text-white hover:bg-indigo-700'}">
                ${picked ? 'הסר' : 'הוסף'}
              </button>
            </li>`;
            })
            .join('')}
        </ul>`;
      root.querySelectorAll('[data-details]').forEach((b) => (b.onclick = () => onSelect(b.dataset.details)));
      root.querySelectorAll('[data-pick]').forEach((b) => {
        b.onclick = () => {
          const code = b.dataset.pick;
          const on = !(code in SWBOT.cache.get().picks);
          SWBOT.schedule.rules.setPick(code, on);
          SWBOT.ui.toast(on ? 'הקורס נוסף למערכת' : 'הקורס הוסר מהמערכת');
        };
      });
    },
  };
})();
