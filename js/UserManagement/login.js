window.SWBOT = window.SWBOT || {};

(function () {
  const { cls } = SWBOT.ui;
  SWBOT.user = SWBOT.user || {};

  SWBOT.user.Login = {
    render(root) {
      root.innerHTML = `
        <h1 class="${cls.h1}">ברוכים הבאים ל-SW-BOT</h1>
        <p class="${cls.muted} mb-6">בחרו את סוג הכניסה למערכת.</p>
        <div class="grid gap-6 md:grid-cols-2">
          <form id="student-login" class="${cls.card} space-y-3">
            <h2 class="${cls.h2}">כניסה לסטודנטים</h2>
            <label class="block text-sm font-medium">מספר סטודנט
              <input name="studentId" inputmode="numeric" required class="${cls.input}" />
            </label>
            <label class="block text-sm font-medium">סיסמה (הדגמה, לפחות 4 תווים)
              <input name="password" type="password" required minlength="4" class="${cls.input}" />
            </label>
            <button class="${cls.btn}">התחבר</button>
          </form>
          <form id="admin-login" class="${cls.card} space-y-3">
            <h2 class="${cls.h2}">כניסה למנהל מערכת</h2>
            <label class="block text-sm font-medium">שם משתמש
              <input name="username" required class="${cls.input}" />
            </label>
            <label class="block text-sm font-medium">סיסמה (הדגמה, לפחות 4 תווים)
              <input name="password" type="password" required minlength="4" class="${cls.input}" />
            </label>
            <button class="${cls.btn}">כניסה לניהול</button>
          </form>
        </div>
        <p class="mt-6 text-xs text-slate-400">ההתחברות היא הדגמה בלבד ואינה בודקת סיסמה אמיתית.</p>`;

      const enter = (user, route) => {
        SWBOT.cache.update((s) => {
          s.user = user;
        });
        SWBOT.ui.toast(`ברוכים הבאים, ${user.name}`);
        location.hash = `#/${route}`;
      };

      root.querySelector('#student-login').onsubmit = (e) => {
        e.preventDefault();
        const id = e.target.studentId.value.trim();
        const prev = SWBOT.cache.get().user;
        const year = prev && prev.role === 'student' ? prev.year : 1;
        enter({ role: 'student', studentId: id, name: `סטודנט/ית ${id}`, year }, 'home');
      };

      root.querySelector('#admin-login').onsubmit = (e) => {
        e.preventDefault();
        const username = e.target.username.value.trim();
        enter({ role: 'admin', studentId: username, name: `מנהל/ת: ${username}`, year: null }, 'admin');
      };
    },
  };
})();
