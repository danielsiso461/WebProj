window.SWBOT = window.SWBOT || {};

(function () {
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  let toastTimer = null;
  let localizedToast = null;

  SWBOT.bus.on('language:changed', () => {
    const el = document.getElementById('toast');
    if (el && localizedToast) {
      el.textContent = SWBOT.i18n.t(localizedToast.key, localizedToast.params);
    }
  });

  SWBOT.bus.on('auth:changed', () => {
    clearTimeout(toastTimer);
    localizedToast = null;
    document.getElementById('toast')?.remove();
  });

  SWBOT.ui = {
    cls: {
      h1: 'ui-title',
      h2: 'ui-heading',
      card: 'ui-surface',
      input: 'ui-input',
      btn: 'ui-button ui-button-primary',
      btnGhost: 'ui-button ui-button-secondary',
      muted: 'ui-muted',
    },
    esc(s) {
      return String(s).replace(/[&<>"']/g, (c) => ESC[c]);
    },
    toastMessage(key, params) {
      SWBOT.ui.toast(SWBOT.i18n.t(key, params));
      localizedToast = { key, params };
    },
    toast(msg) {
      localizedToast = null;
      let el = document.getElementById('toast');
      if (!el) {
        el = document.createElement('div');
        el.id = 'toast';
        el.setAttribute('role', 'status');
        document.body.appendChild(el);
      }
      el.textContent = msg;
      el.style.opacity = '1';
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        el.style.opacity = '0';
        localizedToast = null;
      }, 2600);
    },
  };
})();
