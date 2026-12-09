window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.user = SWBOT.user || {};
  const t = (...args) => SWBOT.i18n.t(...args);

  SWBOT.user.Login = {
    render(root) {
      const title = esc(t('auth.loginTitle')).replace('SW-BOT', (brand) =>
        `<bdi dir="ltr" lang="en" class="student-brand-name">${brand}</bdi>`);
      root.innerHTML = `
        <div class="student-signin">
          <aside class="student-signin__context">
            <div class="student-signin__identity">
              <img class="student-auth-logo" src="assets/sw-bot-logo.svg" width="56" height="56" alt="" />
              <p class="student-signin__college">${esc(t('auth.college'))}</p>
            </div>
            <p class="student-signin__welcome">${esc(t('auth.workspace'))}</p>
            <p class="student-signin__description">${esc(t('auth.workspaceDescription'))}</p>
            <div class="student-signin__illustration" aria-hidden="true">
              <div class="student-signin__calendar"><span></span><span></span><span></span></div>
              <div class="student-signin__notes"><span></span><span></span><span></span></div>
            </div>
          </aside>
          <div class="student-signin__main">
            <h1>${title}</h1>
            <form id="login-form" class="student-fields" novalidate>
              <label class="student-field">${esc(t('auth.username'))}
                <input name="username" type="text" autocomplete="username" dir="auto" required class="${cls.input}"
                  aria-describedby="login-error" />
              </label>
              <div class="student-field">
                <div class="student-field__heading">
                  <label for="login-password">${esc(t('auth.password'))}</label>
                  <button id="login-password-toggle" type="button" class="student-text-button" aria-controls="login-password" aria-pressed="false">
                    ${esc(t('auth.showPassword'))}
                  </button>
                </div>
                <input id="login-password" name="password" type="password" autocomplete="current-password" dir="ltr" required
                  data-password-toggle="login-password-toggle" class="${cls.input}" aria-describedby="login-error" />
              </div>
              <p id="login-error" role="alert" data-draft-message class="student-form-error"></p>
              <button class="${cls.btn} student-signin__submit" type="submit">${esc(t('auth.signIn'))}</button>
            </form>
            <a href="#/register" class="student-text-link student-signin__register">${esc(t('auth.createAccount'))}</a>
            <p class="student-form-note">${esc(t('auth.demoNotice'))}</p>
          </div>
        </div>`;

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
