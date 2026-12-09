window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  SWBOT.user = SWBOT.user || {};

  SWBOT.user.UserProfile = {
    render(root) {
      const s = SWBOT.cache.get();
      if (!s.user) {
        root.innerHTML = `
          <h1 class="${cls.h1}">כניסה למערכת</h1>
          <div class="grid gap-6 md:grid-cols-2">
            <div id="up-login"></div>
            <div id="up-register"></div>
          </div>`;
        SWBOT.user.Login.render(root.querySelector('#up-login'));
        SWBOT.user.Register.render(root.querySelector('#up-register'));
        return;
      }
      const credits = Object.keys(s.picks).reduce((sum, code) => sum + (SWBOT.api.course(code)?.credits || 0), 0);
      root.innerHTML = `
        <h1 class="${cls.h1}">הפרופיל שלי</h1>
        <div class="grid gap-6 md:grid-cols-3">
          <section class="${cls.card} md:col-span-2">
            <h2 class="${cls.h2}">פרטים אקדמיים</h2>
            <dl class="grid grid-cols-2 gap-3 text-sm">
              <div><dt class="text-slate-500">שם</dt><dd class="font-medium">${esc(s.user.name)}</dd></div>
              <div><dt class="text-slate-500">מספר סטודנט</dt><dd class="font-medium">${esc(s.user.studentId)}</dd></div>
              <div><dt class="text-slate-500">מחלקה</dt><dd class="font-medium">הנדסת תוכנה</dd></div>
              <div><dt class="text-slate-500">שנה</dt><dd class="font-medium">שנה ${s.user.year}</dd></div>
              <div><dt class="text-slate-500">קורסים במערכת</dt><dd class="font-medium">${Object.keys(s.picks).length}</dd></div>
              <div><dt class="text-slate-500">נקודות זכות שנבחרו</dt><dd class="font-medium">${credits}</dd></div>
            </dl>
          </section>
          <section class="${cls.card} space-y-3">
            <h2 class="${cls.h2}">חשבון</h2>
            <button id="up-logout" class="${cls.btnGhost} w-full">התנתק</button>
          </section>
        </div>
        <div id="up-register" class="mt-6"></div>`;
      SWBOT.user.Register.render(root.querySelector('#up-register'));
      root.querySelector('#up-logout').onclick = () => {
        SWBOT.cache.update((st) => {
          st.user = null;
        });
      };
    },
  };
})();
