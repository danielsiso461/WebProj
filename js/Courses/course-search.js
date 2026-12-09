window.SWBOT = window.SWBOT || {};

(function () {
  const { cls } = SWBOT.ui;
  SWBOT.courses = SWBOT.courses || {};

  const state = { q: '', semester: 'all', type: 'all' };

  SWBOT.courses.CourseSearch = {
    filtered() {
      const q = state.q.trim();
      return SWBOT.api.courses().filter(
        (c) =>
          (!q ||
            c.name.includes(q) ||
            c.code.startsWith(q) ||
            SWBOT.api.groups(c.code).some((g) => g.lecturer.includes(q))) &&
          (state.semester === 'all' || String(c.semester) === state.semester) &&
          (state.type === 'all' || (state.type === 'elective') === c.elective),
      );
    },
    render(root, onChange) {
      const semesters = [1, 2, 3, 4, 5, 6, 7, 8]
        .map((n) => `<option value="${n}" ${state.semester === String(n) ? 'selected' : ''}>סמסטר ${n}</option>`)
        .join('');
      root.innerHTML = `
        <div class="grid gap-2 sm:grid-cols-3">
          <input id="cs-q" type="search" placeholder="חיפוש לפי שם, קוד קורס או מרצה" value="${SWBOT.ui.esc(state.q)}" aria-label="חיפוש קורס" class="${cls.input} sm:col-span-3" />
          <select id="cs-sem" aria-label="סינון לפי סמסטר" class="${cls.input}">
            <option value="all">כל הסמסטרים</option>${semesters}
          </select>
          <select id="cs-type" aria-label="סינון לפי סוג קורס" class="${cls.input} sm:col-span-2">
            <option value="all" ${state.type === 'all' ? 'selected' : ''}>חובה ובחירה</option>
            <option value="required" ${state.type === 'required' ? 'selected' : ''}>חובה בלבד</option>
            <option value="elective" ${state.type === 'elective' ? 'selected' : ''}>בחירה בלבד</option>
          </select>
        </div>`;
      const q = root.querySelector('#cs-q');
      const sem = root.querySelector('#cs-sem');
      const type = root.querySelector('#cs-type');
      const update = () => {
        state.q = q.value;
        state.semester = sem.value;
        state.type = type.value;
        onChange();
      };
      q.oninput = update;
      sem.onchange = update;
      type.onchange = update;
    },
  };
})();
