window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = { cls: SWBOT.ui.cls, esc: SWBOT.ui.esc };
  SWBOT.chat = SWBOT.chat || {};

  function findCourse(text) {
    const q = text.trim();
    if (!q) return null;
    return SWBOT.CATALOG.find((c) => c.code === q || c.name.includes(q)) || null;
  }

  function answerFor(text) {
    const t = text.trim();
    const add = t.match(/^הוסף קורס\s+(.+)$/);
    if (add) {
      const course = findCourse(add[1]);
      if (!course) return { text: `לא מצאתי קורס בשם "${add[1]}"`, action: null };
      return { text: `הוספתי את ${course.name} למערכת`, action: () => SWBOT.schedule.rules.setPick(course.code, true) };
    }
    const remove = t.match(/^הסר קורס\s+(.+)$/);
    if (remove) {
      const course = findCourse(remove[1]);
      if (!course) return { text: `לא מצאתי קורס בשם "${remove[1]}"`, action: null };
      return { text: `הסרתי את ${course.name} מהמערכת`, action: () => SWBOT.schedule.rules.setPick(course.code, false) };
    }
    if (/^(מה ה?ממוצע|ממוצע)/.test(t)) {
      const s = SWBOT.cache.get();
      const items = Object.keys(s.picks).map((code) => {
        const c = SWBOT.api.course(code);
        return { credits: c.credits, grade: s.grades[code] };
      });
      const avg = SWBOT.grades.rules.weightedAverage(items);
      return { text: avg === null ? 'אין ציונים להצגה עדיין' : `הממוצע המשוקלל שלך הוא ${avg}`, action: null };
    }
    const faq = SWBOT.api.faq().find((f) => t.includes(f.q.slice(0, 6)));
    if (faq) return { text: faq.a, action: null };
    return { text: 'אפשר לנסות: "הוסף קורס <שם>", "הסר קורס <שם>", או "מה הממוצע שלי"', action: null };
  }

  SWBOT.chat.Chat = {
    send(text) {
      const trimmed = text.trim();
      if (!trimmed) return;
      const { text: reply, action } = answerFor(trimmed);
      SWBOT.cache.update((s) => {
        s.chat.push({ role: 'user', text: trimmed });
        s.chat.push({ role: 'bot', text: reply, feedback: null });
        if (action) action();
      });
    },
    render(root) {
      const s = SWBOT.cache.get();
      root.innerHTML = `
        <h1 class="${cls.h1}">צ׳אט SW-BOT</h1>
        <div class="${cls.card} flex h-[70vh] flex-col">
          <div id="chat-log" class="flex-1 space-y-3 overflow-y-auto p-2" aria-live="polite"></div>
          <form id="chat-form" class="mt-3 flex gap-2">
            <input id="chat-input" class="${cls.input}" placeholder='לדוגמה: הוסף קורס מבוא למדעי המחשב' aria-label="הודעה לבוט" />
            <button class="${cls.btn}" type="submit">שלח</button>
          </form>
        </div>`;
      const log = root.querySelector('#chat-log');
      if (!s.chat.length) {
        log.innerHTML = `<p class="${cls.muted}">שלום! אני יכול להוסיף ולהסיר קורסים, לחשב ממוצע ולענות על שאלות נפוצות.</p>`;
      } else {
        SWBOT.chat.ChatHistory.render(log, s.chat);
      }
      root.querySelector('#chat-form').onsubmit = (e) => {
        e.preventDefault();
        const input = root.querySelector('#chat-input');
        SWBOT.chat.Chat.send(input.value);
      };
      log.scrollTop = log.scrollHeight;
    },
  };
})();
