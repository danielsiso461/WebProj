window.SWBOT = window.SWBOT || {};

(function () {
  const { cls } = SWBOT.ui;

  const ROUTES = {
    login: { render: (root) => SWBOT.user.Login.render(root) },
    home: { render: (root) => SWBOT.home.HomePage.render(root) },
    chat: { render: (root) => SWBOT.chat.Chat.render(root) },
    courses: { render: (root) => SWBOT.courses.CourseList.renderPage(root) },
    schedule: { render: (root) => SWBOT.schedule.ScheduleBuilder.render(root) },
    grades: { render: (root) => SWBOT.grades.AverageCalculator.render(root) },
    announcements: { render: (root) => SWBOT.announcements.AnnouncementList.renderPage(root) },
    resources: { render: (root) => SWBOT.resources.ResourcesPage.render(root) },
    profile: { render: (root) => SWBOT.user.UserProfile.render(root) },
    admin: { render: (root) => SWBOT.admin.AdminDashboard.render(root) },
  };

  const currentUser = () => SWBOT.cache.get().user || null;

  // Students never see the admin area; anyone without a session is sent to the entrance page.
  function allowed(key, user) {
    if (!user) return key === 'login';
    if (key === 'login') return false;
    if (key === 'admin') return user.role === 'admin';
    return true;
  }

  function currentRoute() {
    const key = location.hash.replace(/^#\/?/, '') || 'home';
    return ROUTES[key] && allowed(key, currentUser()) ? key : currentUser() ? 'home' : 'login';
  }

  function renderNav() {
    const nav = document.getElementById('nav');
    const user = currentUser();
    const active = currentRoute();
    const links = Object.keys(ROUTES)
      .filter((key) => allowed(key, user))
      .map((key) => {
        const on = key === active;
        return `<a href="#/${key}" class="rounded-lg px-3 py-2 text-sm font-medium ${on ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}"
          ${on ? 'aria-current="page"' : ''}>${SWBOT.i18n.t(key)}</a>`;
      });
    if (user) {
      links.push(`<button id="logout" class="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">${SWBOT.i18n.t('logout')}</button>`);
    }
    nav.innerHTML = links.join('');
    const logout = document.getElementById('logout');
    if (logout) {
      logout.onclick = () => {
        SWBOT.cache.update((s) => {
          s.user = null;
        });
        location.hash = '#/login';
      };
    }
  }

  function render() {
    SWBOT.i18n.apply();
    renderNav();
    const view = document.getElementById('view');
    try {
      ROUTES[currentRoute()].render(view);
    } catch (err) {
      console.error(err);
      view.innerHTML = `<p class="${cls.muted}">אירעה שגיאה בטעינת העמוד</p>`;
    }
  }

  window.addEventListener('hashchange', render);
  SWBOT.bus.on('data:changed', render);
  document.addEventListener('DOMContentLoaded', () => {
    SWBOT.i18n.LanguageSelector.render(document.getElementById('lang-slot'));
    render();
  });
})();
