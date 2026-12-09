window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, searchText } = SWBOT.i18n;
  SWBOT.chat = SWBOT.chat || {};

  const FAQ_TOPICS = {
    faq1: /הרשמה לקורסים|(?:موعد|متى|كيف).*(?:التسجيل|اسجل).*(?:مساق|مقرر)|course registration|register for courses/,
    faq2: /כמה נקודות זכות|(?:كم|عدد).*(?:ساعة معتمدة|ساعات معتمدة|نقاط دراسية|وحدات دراسية)|(?:how many|number of).*(?:credits|credit hours)/,
    faq3: /קורס חובה.*(?:קורס )?בחירה|(?:مساق|مقرر).*(?:اجباري|الزامي|مطلوب).*(?:اختياري)|(?:required|compulsory).*elective/,
    faq4: /איך מחשבים.*ממוצע|(?:كيف|طريقة).*(?:حسب|حساب).*(?:المعدل|المتوسط)|how.*(?:calculate|compute).*(?:average|mean)/,
    faq5: /דחיית מבחן|(?:تاجيل|ارجاء).*(?:امتحان|اختبار)|defer.*exam|exam deferral/,
  };
  const AVERAGE_COMMANDS = [
    /^(?:מה ה?)?ממוצע/,
    /^(?:ما (?:هو )?|احسب )?(?:معدلي|المعدل|متوسطي)(?:\s|[؟?]|$)/,
    /^(?:(?:what(?: is|s)?|show) (?:my |the )?)?(?:weighted )?average(?:\s|[?]|$)/,
  ];

  function findCourse(text) {
    const query = searchText(text);
    if (!query) return null;

    const codeMatch = SWBOT.api.course(query);
    if (codeMatch) return codeMatch;

    const matches = SWBOT.api.courses().map((course) => ({
      course,
      names: ['he', 'ar', 'en'].map((lang) => searchText(SWBOT.i18n.courseName(course, lang))),
    }));
    return matches.find(({ names }) => names.includes(query))?.course
      || matches.find(({ names }) => names.some((name) => name.includes(query)))?.course
      || null;
  }

  function answerFor(text) {
    const query = searchText(text);
    const [verb, noun, ...words] = text.split(/\s+/);
    const command = searchText([verb, noun].join(' '));
    const add = /^(?:הוסף קורס|(?:اضف|اضافة) (?:ال)?(?:مساق|مقرر|دورة)ا?|add course)$/.test(command);
    const remove = /^(?:הסר קורס|(?:احذف|ازل|ازالة|حذف) (?:ال)?(?:مساق|مقرر|دورة)ا?|remove course)$/.test(command);
    if ((add || remove) && words.length) {
      const courseQuery = words.join(' ');
      const course = findCourse(courseQuery);
      if (!course) return { key: 'chat.answer.courseNotFound', params: { query: courseQuery } };
      SWBOT.schedule.rules.setPick(course.code, add);
      return { key: add ? 'chat.answer.courseAdded' : 'chat.answer.courseRemoved', courseCode: course.code };
    }

    if (AVERAGE_COMMANDS.some((command) => command.test(query))) {
      const state = SWBOT.cache.get();
      const items = Object.keys(state.picks).flatMap((code) => {
        const course = SWBOT.api.course(code);
        return course ? [{ credits: course.credits, grade: state.grades[code] }] : [];
      });
      const average = SWBOT.grades.rules.weightedAverage(items);
      return average === null ? { key: 'chat.answer.noGrades' } : { key: 'chat.answer.average', average };
    }

    const withoutQuestionMark = query.replace(/[?؟]+$/, '');
    const faq = SWBOT.api.faq().find((item) => {
      const key = `resources.${item.id}.question`;
      return FAQ_TOPICS[item.id]?.test(query)
        || ['he', 'ar', 'en'].some((lang) => (
          searchText(t(key, {}, lang)).replace(/[?؟]+$/, '') === withoutQuestionMark
        ))
        || query.includes(searchText(item.q.slice(0, 6)));
    });
    if (faq) return { key: `resources.${faq.id}.answer`, sample: true };
    return { key: 'chat.answer.help' };
  }

  SWBOT.chat.Chat = {
    send(text) {
      const trimmed = text.trim();
      if (!trimmed) return;

      let reply;
      try {
        reply = answerFor(trimmed);
      } catch {
        reply = { key: 'chat.answer.error' };
      }
      SWBOT.cache.update((state) => {
        state.chat.push({ role: 'user', text: trimmed });
        state.chat.push({ role: 'bot', reply, feedback: null });
      });
    },
    render(root) {
      const state = SWBOT.cache.get();
      root.innerHTML = `
        <h1 class="${cls.h1}">${esc(t('chat.title'))}</h1>
        <div class="${cls.card} flex h-[70vh] flex-col">
          <div id="chat-log" class="flex-1 space-y-3 overflow-y-auto p-2" role="log" aria-label="${esc(t('chat.history'))}"></div>
          <form id="chat-form" class="mt-3 flex gap-2">
            <input id="chat-input" class="${cls.input} min-w-0" placeholder="${esc(t('chat.placeholder'))}" aria-label="${esc(t('chat.input'))}" dir="auto" />
            <button class="${cls.btn}" type="submit">${esc(t('chat.send'))}</button>
          </form>
        </div>`;
      const log = root.querySelector('#chat-log');
      if (!state.chat.length) {
        log.innerHTML = `<p class="${cls.muted}">${esc(t('chat.welcome'))}</p>`;
      } else {
        SWBOT.chat.ChatHistory.render(log, state.chat);
      }
      root.querySelector('#chat-form').onsubmit = (event) => {
        event.preventDefault();
        const input = root.querySelector('#chat-input');
        const message = input.value;
        input.value = '';
        SWBOT.chat.Chat.send(message);
        root.querySelector('#chat-input')?.focus();
      };
      log.scrollTop = log.scrollHeight;
    },
  };
})();
