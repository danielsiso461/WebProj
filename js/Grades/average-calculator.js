window.SWBOT = window.SWBOT || {};

(function () {
  const { cls } = SWBOT.ui;
  SWBOT.grades = SWBOT.grades || {};

  SWBOT.grades.rules = {
    weightedAverage(items) {
      const graded = items.filter((i) => typeof i.grade === 'number' && i.credits > 0);
      const credits = graded.reduce((sum, i) => sum + i.credits, 0);
      if (!credits) return null;
      const total = graded.reduce((sum, i) => sum + i.grade * i.credits, 0);
      return Math.round((total / credits) * 10) / 10;
    },
  };

  SWBOT.grades.AverageCalculator = {
    render(root) {
      const s = SWBOT.cache.get();
      const items = Object.keys(s.picks).map((code) => {
        const c = SWBOT.api.course(code);
        return { code, name: c.name, credits: c.credits, grade: s.grades[code] };
      });
      const avg = SWBOT.grades.rules.weightedAverage(items);
      const graded = items.filter((i) => typeof i.grade === 'number');
      root.innerHTML = `
        <h1 class="${cls.h1}">ממוצע משוקלל</h1>
        <div class="grid gap-6 md:grid-cols-3">
          <section class="${cls.card} md:col-span-2">
            <h2 class="${cls.h2}">ציונים</h2>
            <div id="ac-input"></div>
          </section>
          <section class="${cls.card} text-center">
            <h2 class="${cls.h2}">ממוצע</h2>
            <p class="my-4 text-5xl font-bold text-indigo-700">${avg === null ? '—' : avg}</p>
            <p class="${cls.muted}">מחושב לפי ${graded.length} קורסים עם ציון</p>
          </section>
        </div>`;
      SWBOT.grades.GradeInput.render(root.querySelector('#ac-input'));
    },
  };
})();
