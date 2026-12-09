window.SWBOT = window.SWBOT || {};

(function () {
  const { cls } = SWBOT.ui;
  SWBOT.user = SWBOT.user || {};
  const t = (...args) => SWBOT.i18n.t(...args);

  SWBOT.user.Login = {
    render(root) {
      root.innerHTML = `
        <h1 class="${cls.h1}">${t('auth.loginTitle')}</h1>
        <form id="login-form" class="${cls.card} max-w-lg space-y-3" novalidate>
          <label class="block text-sm font-medium">${t('auth.username')}
            <input name="username" type="text" autocomplete="username" dir="auto" required class="${cls.input}" />
          </label>
          <label class="block text-sm font-medium">${t('auth.password')}
            <input id="login-password" name="password" type="password" autocomplete="current-password" dir="ltr" required
              data-password-toggle="login-password-toggle" class="${cls.input}" />
          </label>
          <button id="login-password-toggle" type="button" class="${cls.btnGhost}" aria-controls="login-password" aria-pressed="false">
            ${t('auth.showPassword')}
          </button>
          <p id="login-error" role="alert" data-draft-message class="text-sm text-rose-700"></p>
          <div class="flex flex-wrap items-center gap-3">
            <button class="${cls.btn}" type="submit">${t('auth.signIn')}</button>
            <a href="#/register" class="font-medium text-indigo-700 underline">${t('auth.createAccount')}</a>
          </div>
        </form>
        <p class="mt-6 text-xs text-slate-500">${t('auth.demoNotice')}</p>`;

      const form = root.querySelector('#login-form');
      const password = form.elements.namedItem('password');
      const toggle = form.querySelector('#login-password-toggle');
      toggle.onclick = () => {
        const visible = password.type === 'password';
        password.type = visible ? 'text' : 'password';
        toggle.setAttribute('aria-pressed', String(visible));
        toggle.textContent = t(visible ? 'auth.hidePassword' : 'auth.showPassword');
      };

      form.onsubmit = (event) => {
        event.preventDefault();
        const result = SWBOT.user.Auth.login(form.elements.namedItem('username').value, password.value);
        if (result.error) {
          const notice = form.querySelector('#login-error');
          notice.dataset.draftMessage = result.error;
          notice.textContent = t(result.error);
          return;
        }
        SWBOT.ui.toastMessage('auth.welcome', { name: result.profile.name });
        location.hash = result.profile.role === 'admin' ? '#/admin' : '#/home';
      };
    },
  };
})();
