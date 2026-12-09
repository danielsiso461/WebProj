window.SWBOT = window.SWBOT || {};

(function () {
  const { cls } = SWBOT.ui;
  SWBOT.admin = SWBOT.admin || {};

  SWBOT.admin.DataManagement = {
    render(root) {
      root.innerHTML = `
        <h2 class="${cls.h2}">ניהול נתונים</h2>
        <p class="mb-3 ${cls.muted}">הנתונים נשמרים בדפדפן זה בלבד (localStorage).</p>
        <div class="flex flex-wrap gap-2">
          <button id="data-reset" class="${cls.btnGhost}">איפוס נתוני משתמש</button>
        </div>`;
      root.querySelector('#data-reset').onclick = () => {
        if (!confirm('לאפס את כל הנתונים השמורים בדפדפן?')) return;
        SWBOT.cache.reset();
        SWBOT.ui.toast('הנתונים אופסו');
      };
    },
  };
})();
