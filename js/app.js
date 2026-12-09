window.SWBOT = window.SWBOT || {};

(function () {
  const { cls } = SWBOT.ui;
  const auth = SWBOT.user.Auth;

  const ROUTES = {
    login: (root) => SWBOT.user.Login.render(root),
    register: (root) => SWBOT.user.Register.render(root),
    home: (root) => SWBOT.home.HomePage.render(root),
    chat: (root) => SWBOT.chat.Chat.render(root),
    courses: (root) => SWBOT.courses.CourseList.renderPage(root),
    schedule: (root) => SWBOT.schedule.ScheduleBuilder.render(root),
    grades: (root) => SWBOT.grades.AverageCalculator.render(root),
    announcements: (root) => SWBOT.announcements.AnnouncementList.renderPage(root),
    resources: (root) => SWBOT.resources.ResourcesPage.render(root),
    profile: (root) => SWBOT.user.UserProfile.render(root),
    admin: (root) => SWBOT.admin.AdminDashboard.render(root),
  };

  function currentRoute() {
    const requested = location.hash.replace(/^#\/?/, '');
    if (Object.hasOwn(ROUTES, requested) && auth.canAccess(requested)) return requested;
    const profile = auth.currentUser();
    const route = profile?.role === 'admin' ? 'admin' : profile ? 'home' : 'login';
    history.replaceState(history.state, '', `#/${route}`);
    return route;
  }

  function renderNav(active) {
    const nav = document.getElementById('nav');
    const t = SWBOT.i18n.t;
    const links = Object.keys(ROUTES)
      .filter((key) => auth.canAccess(key))
      .map((key) => {
        const on = key === active;
        return `<a href="#/${key}" class="rounded-lg px-3 py-2 text-sm font-medium ${on ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}"
          ${on ? 'aria-current="page"' : ''}>${t(key)}</a>`;
      });
    if (auth.currentUser()) {
      links.push(`<button id="logout" class="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">${t('logout')}</button>`);
    }
    nav.innerHTML = links.join('');
    const logout = document.getElementById('logout');
    if (logout) logout.onclick = () => auth.logout();
  }

  function draftControls(view) {
    const fields = new Map();
    for (const field of view.querySelectorAll('input, select, textarea')) {
      if (field.type === 'file') continue;
      const key = field.id || field.dataset.grade || (field.form?.id && field.name && `${field.form.id}:${field.name}`);
      if (key) fields.set(key, field);
    }
    return fields;
  }

  // These drafts only survive a locale change on the current route and account.
  function captureDraft(view) {
    const values = new Map();
    for (const [key, field] of draftControls(view)) {
      values.set(key, {
        value: field.value,
        checked: field.checked,
        showPassword: field.dataset.passwordToggle && field.type === 'text',
      });
    }
    const messages = new Map();
    for (const alert of view.querySelectorAll('[data-draft-message]')) {
      if (alert.dataset.draftMessage) messages.set(alert.id, alert.dataset.draftMessage);
    }

    return () => {
      for (const [key, field] of draftControls(view)) {
        const saved = values.get(key);
        if (!saved) continue;
        field.value = saved.value;
        if (field.type === 'checkbox' || field.type === 'radio') field.checked = saved.checked;
        if (saved.showPassword) document.getElementById(field.dataset.passwordToggle)?.click();
        if (field.hasAttribute('data-refresh-options')) field.dispatchEvent(new Event('change'));
        if (field.type === 'search') field.dispatchEvent(new Event('input'));
      }
      for (const alert of view.querySelectorAll('[data-draft-message]')) {
        const key = messages.get(alert.id);
        if (!key) continue;
        alert.dataset.draftMessage = key;
        alert.textContent = SWBOT.i18n.t(key);
      }
    };
  }

  let renderedRoute = null;
  function render(keepDraft = false) {
    const route = currentRoute();
    const view = document.getElementById('view');
    const restoreDraft = keepDraft && renderedRoute === route ? captureDraft(view) : null;
    SWBOT.i18n.apply();
    renderNav(route);
    try {
      ROUTES[route](view);
      renderedRoute = route;
      restoreDraft?.();
    } catch (error) {
      console.error(error);
      view.innerHTML = `<p class="${cls.muted}">${SWBOT.i18n.t('app.loadError')}</p>`;
    }
  }

  window.addEventListener('hashchange', () => render());
  SWBOT.bus.on('data:changed', () => render());
  SWBOT.bus.on('language:changed', () => render(true));
  SWBOT.bus.on('auth:changed', () => {
    SWBOT.courses?.resetView?.();
    render();
  });
  document.addEventListener('DOMContentLoaded', () => {
    SWBOT.i18n.LanguageSelector.render(document.getElementById('lang-slot'));
    render();
  });
})();
