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
      h1: 'mb-4 text-2xl font-bold text-slate-900',
      h2: 'mb-3 text-lg font-bold text-slate-900',
      card: 'rounded-xl border border-slate-200 bg-white p-5 shadow-sm',
      input: 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500',
      btn: 'rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700',
      btnGhost: 'rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-slate-50',
      muted: 'text-sm text-slate-500',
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
        el.className =
          'fixed bottom-4 start-4 z-50 rounded-lg bg-slate-900 px-4 py-2 text-sm text-white shadow-lg transition-opacity';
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
