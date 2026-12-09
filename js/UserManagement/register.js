window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.user = SWBOT.user || {};

  SWBOT.user.Register = {
    render(root) {
      const user = SWBOT.cache.get().user || { name: '', studentId: '', year: 1 };
      root.innerHTML = `
        <form class="${cls.card} space-y-3">
          <h2 class="${cls.h2}">הרשמה / עדכון פרטים</h2>
          <label class="block text-sm font-medium">שם מלא
            <input name="name" required value="${esc(user.name)}" class="${cls.input}" />
          </label>
          <label class="block text-sm font-medium">מספר סטודנט
            <input name="studentId" inputmode="numeric" required value="${esc(user.studentId)}" class="${cls.input}" />
          </label>
          <label class="block text-sm font-medium">שנת לימודים
            <select name="year" class="${cls.input}">
              ${[1, 2, 3, 4].map((y) => `<option value="${y}" ${y === Number(user.year) ? 'selected' : ''}>שנה ${y}</option>`).join('')}
            </select>
          </label>
          <p class="text-xs text-slate-500">מחלקה: הנדסת תוכנה (קבועה)</p>
          <button class="${cls.btn}">שמור פרטים</button>
        </form>`;
      root.querySelector('form').onsubmit = (e) => {
        e.preventDefault();
        const f = e.target;
        SWBOT.cache.update((s) => {
          s.user = { name: f.name.value.trim(), studentId: f.studentId.value.trim(), year: Number(f.year.value) };
        });
        SWBOT.ui.toast('הפרטים נשמרו');
      };
    },
  };
})();
