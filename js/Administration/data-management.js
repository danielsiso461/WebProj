window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.admin = SWBOT.admin || {};

  SWBOT.admin.DataManagement = {
    render(root) {
      const { t } = SWBOT.i18n;
      root.innerHTML = `
        <h2 id="adm-data-title" class="${cls.h2}">${esc(t('admin.data'))}</h2>
        <p class="${cls.muted}">${esc(t('admin.storage'))}</p>
        <button id="data-reset" type="button" class="${cls.btnGhost}">${esc(t('admin.reset'))}</button>`;
      root.querySelector('#data-reset').onclick = () => {
        if (SWBOT.user.Auth.currentUser()?.role !== 'admin' || !confirm(t('admin.confirmReset'))) return;
        SWBOT.cache.reset();
        SWBOT.ui.toastMessage('admin.resetDone');
      };
    },
  };
})();
