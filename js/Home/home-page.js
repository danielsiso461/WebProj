window.SWBOT = window.SWBOT || {};

(function () {
  const { cls } = SWBOT.ui;
  SWBOT.home = SWBOT.home || {};

  SWBOT.home.HomePage = {
    render(root) {
      const s = SWBOT.cache.get();
      const user = s.user ? s.user.name : 'סטודנט/ית';
      const hours = Object.keys(s.picks).length;
      const latest = SWBOT.api.announcements().slice(0, 3);
      root.innerHTML = `
        <section class="${cls.card} bg-gradient-to-l from-indigo-600 to-indigo-800 text-white">
          <h1 class="text-2xl font-bold">שלום ${SWBOT.ui.esc(user)} 👋</h1>
          <p class="mt-1 text-indigo-100">יש לך ${hours} קורסים במערכת השנה</p>
          <div class="mt-4 flex flex-wrap gap-2">
            <a href="#/schedule" class="rounded-lg bg-white px-4 py-2 text-sm font-medium text-indigo-700">למערכת השעות</a>
            <a href="#/courses" class="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium">חיפוש קורסים</a>
          </div>
        </section>
        <section class="mt-6 grid gap-6 md:grid-cols-2">
          <div class="${cls.card}">
            <h2 class="${cls.h2}">הודעות אחרונות</h2>
            <div id="home-ann"></div>
          </div>
          <div class="${cls.card}">
            <h2 class="${cls.h2}">גישה מהירה</h2>
            <ul class="grid grid-cols-2 gap-2 text-sm">
              <li><a class="block rounded-lg bg-slate-50 p-3 hover:bg-slate-100" href="#/grades">ממוצע משוקלל</a></li>
              <li><a class="block rounded-lg bg-slate-50 p-3 hover:bg-slate-100" href="#/chat">צ׳אט</a></li>
              <li><a class="block rounded-lg bg-slate-50 p-3 hover:bg-slate-100" href="#/resources">שאלות נפוצות וטפסים</a></li>
              <li><a class="block rounded-lg bg-slate-50 p-3 hover:bg-slate-100" href="#/profile">הפרופיל שלי</a></li>
            </ul>
          </div>
        </section>`;
      const slot = root.querySelector('#home-ann');
      slot.innerHTML = latest.length
        ? `<ul class="space-y-2">${latest
            .map((a) => `<li class="rounded-lg bg-slate-50 p-3 text-sm"><strong>${SWBOT.ui.esc(a.title)}</strong><div class="${cls.muted}">${SWBOT.ui.esc(a.body)}</div></li>`)
            .join('')}</ul>`
        : `<p class="${cls.muted}">אין הודעות</p>`;
    },
  };
})();
