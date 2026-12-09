window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, courseName, lang, number } = SWBOT.i18n;
  SWBOT.courses = SWBOT.courses || {};

  let selected = null;

  SWBOT.courses.resetView = () => {
    selected = null;
    SWBOT.courses.CourseSearch.reset();
  };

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
        <h1 class="${cls.h1}">${esc(t('courses.title'))}</h1>
        ${lang() !== 'he' ? `<p class="${cls.muted} mb-3">${esc(t('courses.nameTranslation'))}</p>` : ''}
        <div class="grid gap-6 lg:grid-cols-5">
          <section class="min-w-0 space-y-3 lg:col-span-3">
            <div id="cp-search"></div>
            <div id="cp-list" class="${cls.card} px-4 py-2"></div>
          </section>
          <aside id="cp-details" class="${cls.card} min-w-0 lg:col-span-2 lg:sticky lg:top-20 lg:self-start"></aside>
        </div>`;
      SWBOT.courses.CourseSearch.render(root.querySelector('#cp-search'), () => drawList(root));
      draw(root);
    },

    render(root, selectedCode, onSelect) {
      const list = SWBOT.courses.CourseSearch.filtered();
      const picks = SWBOT.cache.get().picks;
      if (!list.length) {
        root.innerHTML = `<p class="${cls.muted} py-6 text-center">${esc(t('courses.noneMatching'))}</p>`;
        return;
      }
      root.innerHTML = `
        <ul class="divide-y divide-slate-100">
          ${list.map((course) => {
            const code = esc(course.code);
            const picked = course.code in picks;
            const semester = t('academic.semester', { semester: number(course.semester) });
            const credits = t('academic.credits', { credits: number(course.credits) });
            return `
              <li class="flex items-center justify-between gap-3 py-3 ${course.code === selectedCode ? 'bg-indigo-50' : ''}">
                <button data-details="${code}" class="min-w-0 text-start">
                  <span class="block font-medium" dir="auto">${esc(courseName(course))}</span>
                  <span class="block text-xs text-slate-500"><bdi dir="ltr">${code}</bdi> · ${esc(semester)} · ${esc(t(course.elective ? 'academic.elective' : 'academic.required'))} · ${esc(credits)}</span>
                </button>
                <button data-pick="${code}" aria-pressed="${picked}"
                  class="shrink-0 rounded-lg px-3 py-1 text-xs font-medium ${picked ? 'bg-rose-50 text-rose-700 hover:bg-rose-100' : 'bg-indigo-600 text-white hover:bg-indigo-700'}">
                  ${esc(t(picked ? 'academic.remove' : 'academic.add'))}
                </button>
              </li>`;
          }).join('')}
        </ul>`;
      root.querySelectorAll('[data-details]').forEach((button) => {
        button.onclick = () => onSelect(button.dataset.details);
      });
      root.querySelectorAll('[data-pick]').forEach((button) => {
        button.onclick = () => {
          const code = button.dataset.pick;
          const on = !(code in SWBOT.cache.get().picks);
          SWBOT.schedule.rules.setPick(code, on);
          SWBOT.ui.toastMessage(on ? 'courses.added' : 'courses.removed');
        };
      });
    },
  };
})();
