window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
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
    ...SWBOT.admin.routes,
  };

  function currentRoute() {
    const requested = location.hash.replace(/^#\/?/, '');
    if (Object.hasOwn(ROUTES, requested) && auth.canAccess(requested)) return requested;
    const profile = auth.currentUser();
    const route = profile?.role === 'admin' ? 'admin' : profile ? 'home' : 'login';
    history.replaceState(history.state, '', `#/${route}`);
    return route;
  }

  const STUDY_ROUTES = ['home', 'courses', 'schedule', 'grades'];
  const SUPPORT_ROUTES = ['chat', 'resources', 'announcements'];

  function navLink(route, active, label) {
    const current = route === active ? 'page' : route === 'admin' && active.startsWith('admin/') ? 'location' : '';
    return `<a class="app-nav-link" href="#/${route}" ${current ? `aria-current="${current}"` : ''}>${esc(label)}</a>`;
  }

  function renderNav(active) {
    const nav = document.getElementById('nav');
    const sidebar = document.getElementById('sidebar');
    const guest = document.getElementById('guest-nav');
    const account = document.getElementById('account-slot');
    const t = SWBOT.i18n.t;
    const profile = auth.currentUser();
    document.body.classList.toggle('has-session', Boolean(profile));
    if (!profile) {
      nav.innerHTML = ['login', 'register'].map((route) => navLink(route, active, t(route))).join('');
      guest.append(nav);
      account.replaceChildren();
      return;
    }

    sidebar.append(nav);
    const group = (label, routes) => `<div class="nav-group">
      <p>${esc(t(label))}</p>
      ${routes.map((route) => navLink(route, active, t(route))).join('')}
    </div>`;
    nav.innerHTML = [
      group('app.navStudy', STUDY_ROUTES),
      group('app.navSupport', SUPPORT_ROUTES),
      auth.canAccess('admin') ? group('app.navAdmin', ['admin']) : '',
      `<div class="nav-session">
        ${navLink('profile', active, t('profile'))}
        <button id="logout" type="button" class="app-nav-link">${esc(t('logout'))}</button>
      </div>`,
    ].join('');
    document.getElementById('logout').onclick = () => auth.logout();
    account.innerHTML = `<a href="#/profile" class="account-link" aria-label="${esc(t('app.openProfile', { name: profile.name }))}"
      ${active === 'profile' ? 'aria-current="page"' : ''}>
      <span class="account-mark" aria-hidden="true"></span><bdi>${esc(profile.name)}</bdi>
    </a>`;
  }

  function setNavigationOpen(open) {
    const toggle = document.getElementById('nav-toggle');
    toggle.setAttribute('aria-expanded', String(open));
    document.getElementById('sidebar').classList.toggle('is-open', open);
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
        invalid: field.getAttribute('aria-invalid'),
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
        if (saved.invalid !== null) field.setAttribute('aria-invalid', saved.invalid);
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
    view.dataset.route = route;
    const restoreDraft = keepDraft && renderedRoute === route ? captureDraft(view) : null;
    const routeChanged = renderedRoute !== null && renderedRoute !== route;
    if (routeChanged) setNavigationOpen(false);
    SWBOT.i18n.apply();
    renderNav(route);
    try {
      ROUTES[route](view);
      renderedRoute = route;
      restoreDraft?.();
      if (routeChanged) {
        view.focus({ preventScroll: true });
        window.scrollTo(0, 0);
      }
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
    const toggle = document.getElementById('nav-toggle');
    const sidebar = document.getElementById('sidebar');
    toggle.onclick = () => setNavigationOpen(toggle.getAttribute('aria-expanded') === 'false');
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !sidebar.classList.contains('is-open')) return;
      if (event.target !== toggle && !sidebar.contains(event.target)) return;
      setNavigationOpen(false);
      toggle.focus();
    });
    sidebar.addEventListener('click', (event) => {
      if (event.target.closest('[aria-current="page"]') && sidebar.classList.contains('is-open')) {
        setNavigationOpen(false);
        document.getElementById('view').focus();
      }
    });
    document.querySelector('.skip-link').onclick = (event) => {
      event.preventDefault();
      document.getElementById('view').focus();
    };
    SWBOT.i18n.LanguageSelector.render(document.getElementById('lang-slot'));
    render();
  });
})();
