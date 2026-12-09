window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.home = SWBOT.home || {};

  SWBOT.home.HomePage = {
    render(root) {
      const { t, number } = SWBOT.i18n;
      const state = SWBOT.cache.get();
      const name = state.user?.name || t('home.guest');
      const count = number(Object.keys(state.scheduleCourses).length);
      const latest = SWBOT.announcements.AnnouncementList.all()
        .slice(0, 3)
        .map((announcement) => SWBOT.announcements.AnnouncementItem.display(announcement));

      const greeting = t('home.greeting', { name: '\u2068' + name + '\u2069' });
      root.innerHTML = `
        <section class="${cls.card} bg-gradient-to-l from-indigo-600 to-indigo-800 text-white">
          <h1 class="text-2xl font-bold">${esc(greeting)}</h1>
          <p class="mt-1 text-indigo-100">${esc(t('home.scheduleCount', { count }))}</p>
          <div class="mt-4 flex flex-wrap gap-2">
            <a href="#/schedule" class="rounded-lg bg-white px-4 py-2 text-sm font-medium text-indigo-700">${esc(t('home.openSchedule'))}</a>
            <a href="#/courses" class="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium">${esc(t('home.findCourses'))}</a>
          </div>
        </section>
        <section class="mt-6 grid gap-6 md:grid-cols-2">
          <div class="${cls.card}">
            <h2 class="${cls.h2}">${esc(t('home.latest'))}</h2>
            <div id="home-ann"></div>
          </div>
          <div class="${cls.card}">
            <h2 class="${cls.h2}">${esc(t('home.shortcuts'))}</h2>
            <ul class="grid grid-cols-2 gap-2 text-sm">
              <li><a class="block rounded-lg bg-slate-50 p-3 hover:bg-slate-100" href="#/grades">${esc(t('home.average'))}</a></li>
              <li><a class="block rounded-lg bg-slate-50 p-3 hover:bg-slate-100" href="#/chat">${esc(t('chat'))}</a></li>
              <li><a class="block rounded-lg bg-slate-50 p-3 hover:bg-slate-100" href="#/resources">${esc(t('home.resources'))}</a></li>
              <li><a class="block rounded-lg bg-slate-50 p-3 hover:bg-slate-100" href="#/profile">${esc(t('home.profile'))}</a></li>
            </ul>
          </div>
        </section>`;
      const slot = root.querySelector('#home-ann');
      slot.innerHTML = latest.length
        ? `<ul class="space-y-2">${latest
            .map((item) => `
              <li class="rounded-lg bg-slate-50 p-3 text-sm">
                <strong dir="auto">${esc(item.title)}</strong>
                <p class="text-slate-700" dir="auto">${esc(item.body)}</p>
                <p class="mt-1 ${cls.muted}">${esc(item.source)}</p>
              </li>`)
            .join('')}</ul>`
        : `<p class="${cls.muted}">${esc(t('announcement.empty'))}</p>`;
    },
  };
})();
