window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, number } = SWBOT.i18n;
  SWBOT.grades = SWBOT.grades || {};

  const isGraded = (item) => typeof item.grade === 'number' && item.credits > 0;

  SWBOT.grades.rules = {
    weightedAverage(items) {
      const graded = items.filter(isGraded);
      const credits = graded.reduce((sum, i) => sum + i.credits, 0);
      if (!credits) return null;
      const total = graded.reduce((sum, i) => sum + i.grade * i.credits, 0);
      return Math.round((total / credits) * 10) / 10;
    },
  };

  SWBOT.grades.AverageCalculator = {
    render(root) {
      const s = SWBOT.cache.get();
      const items = Object.keys(s.picks).map((code) => ({
        credits: SWBOT.api.course(code)?.credits,
        grade: s.grades[code],
      }));
      const avg = SWBOT.grades.rules.weightedAverage(items);
      const count = items.filter(isGraded).length;
      root.innerHTML = `
        <h1 class="${cls.h1}">${esc(t('grades.title'))}</h1>
        <div class="grid gap-6 md:grid-cols-3">
          <section class="${cls.card} md:col-span-2">
            <h2 class="${cls.h2}">${esc(t('grades.entries'))}</h2>
            <div id="ac-input"></div>
          </section>
          <section class="${cls.card} text-center">
            <h2 class="${cls.h2}">${esc(t('grades.average'))}</h2>
            <p class="my-4 text-5xl font-bold text-indigo-700">${avg === null ? '—' : esc(number(avg))}</p>
            <p class="${cls.muted}">${esc(t('grades.count', { count: number(count) }))}</p>
          </section>
        </div>`;
      SWBOT.grades.GradeInput.render(root.querySelector('#ac-input'));
    },
  };
})();
