window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.home = SWBOT.home || {};

  SWBOT.home.HomePage = {
    render(root) {
      const { t, number, date } = SWBOT.i18n;
      const state = SWBOT.cache.get();
      const profile = state.user;
      const name = profile?.name || t('home.guest');
      const count = number(Object.keys(state.scheduleCourses).length);
      const latest = SWBOT.api.visibleAnnouncements().slice(0, 3);
      const shortcuts = [
        ['courses', 'home.findCourses'],
        ['grades', 'home.average'],
        ['chat', 'chat'],
        ['resources', 'home.resources'],
        ['profile', 'home.profile'],
      ];

      const greeting = t('home.greeting', { name: '\u2068' + name + '\u2069' });
      root.innerHTML = `
        <div class="student-home">
          <div class="student-home__intro">
            <header class="student-home__greeting">
              <h1>${esc(greeting)}</h1>
              ${profile?.role === 'student' ? `<ul class="student-home__context">
                <li>${esc(t('department.' + profile.department))}</li>
                <li>${esc(t('auth.yearValue', { number: number(profile.year) }))}</li>
                <li>${esc(t('auth.semesterValue', { number: number(profile.semester) }))}</li>
              </ul>` : ''}
            </header>
            <section class="student-home__timetable" aria-labelledby="home-timetable-title">
              <h2 id="home-timetable-title">${esc(t('schedule'))}</h2>
              <p>${esc(t('home.scheduleCount', { count }))}</p>
              <a href="#/schedule" class="student-text-link student-forward">${esc(t('home.openSchedule'))}</a>
            </section>
          </div>
          <div class="student-home__body">
            <section class="student-home__bulletin" aria-labelledby="home-bulletin-title">
              <header class="student-section-heading">
                <h2 id="home-bulletin-title">${esc(t('home.latest'))}</h2>
                <a href="#/announcements" class="student-text-link student-forward">${esc(t('home.allAnnouncements'))}</a>
              </header>
              <div id="home-ann"></div>
            </section>
            <section class="student-home__shortcuts" aria-labelledby="home-shortcuts-title">
              <header class="student-section-heading">
                <h2 id="home-shortcuts-title">${esc(t('home.shortcuts'))}</h2>
              </header>
              <ul>
                ${shortcuts.map(([route, key]) => `<li><a class="student-forward" href="#/${route}">${esc(t(key))}</a></li>`).join('')}
              </ul>
            </section>
          </div>
        </div>`;
      const slot = root.querySelector('#home-ann');
      slot.innerHTML = latest.length
        ? `<ul class="student-home__updates">${latest.map((announcement) => {
            const item = SWBOT.announcements.AnnouncementItem.display(announcement);
            const langAttr = item.language ? `lang="${esc(item.language)}"` : '';
            return `<li>
              <div class="student-home__update-meta">
                <span dir="auto">${esc(item.category)}</span>
                ${announcement.date ? `<time datetime="${esc(announcement.date)}">${esc(date(announcement.date))}</time>` : ''}
                ${announcement.priority === 'high' ? `<span>${esc(t('announcement.priority.high'))}</span>` : ''}
                ${item.source ? `<span>${esc(item.source)}</span>` : ''}
              </div>
              <h3 dir="auto" ${langAttr}>${esc(item.title)}</h3>
              <p dir="auto" ${langAttr}>${esc(item.body)}</p>
            </li>`;
          }).join('')}</ul>`
        : `<p class="${cls.muted}">${esc(t('announcement.empty'))}</p>`;
    },
  };
})();
