window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, searchText } = SWBOT.i18n;
  SWBOT.chat = SWBOT.chat || {};

  let useAi = false;
  let activeMessage = null;
  let renderedConversation = null;
  let renderedReply = null;
  let renderedPending = false;
  SWBOT.bus.on('auth:changed', () => {
    useAi = false;
    if (activeMessage) {
      activeMessage.pending = false;
      SWBOT.cache.recordChatOutcome(activeMessage);
    }
    activeMessage = null;
    renderedConversation = null;
  });

  function preserveChatInputs(root) {
    const focused = root.contains(document.activeElement) ? document.activeElement : null;
    const selection = focused?.selectionStart === undefined ? null : [focused.selectionStart, focused.selectionEnd];
    const drafts = [];
    for (const field of root.querySelectorAll('#chat-input, .chat-answer-tools textarea')) {
      const open = field.closest('details')?.open;
      if (field.value || open) drafts.push({ id: field.id, value: field.value, open });
    }

    return () => {
      for (const { id, value, open } of drafts) {
        const field = document.getElementById(id);
        if (!field) continue;
        field.value = value;
        if (open) field.closest('details').open = true;
      }
      const control = focused?.id ? document.getElementById(focused.id) : null;
      if (!control) return;
      control.focus({ preventScroll: true });
      if (selection?.[0] != null) control.setSelectionRange(...selection);
    };
  }

  function showLatestTurn(log, providerFinished) {
    const first = log.firstElementChild?.getBoundingClientRect();
    const lastTurn = log.lastElementChild;
    const response = providerFinished ? lastTurn?.querySelector('.chat-ai-answer, .chat-response-status') : null;
    const target = (response || lastTurn)?.getBoundingClientRect();
    if (first && target) log.scrollTop = target.top - first.top;
  }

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
      const { average } = SWBOT.grades.rules.summary();
      return average === null ? { key: 'chat.answer.noGrades' } : { key: 'chat.answer.average', average };
    }

    const questions = SWBOT.api.faq();
    const normalizeQuestion = (value) => searchText(value).replace(/[?؟]+$/, '').trim();
    const withoutQuestionMark = normalizeQuestion(query);
    const managed = questions.find((item) => item.sample === false &&
      Object.values(item.question).some((value) => normalizeQuestion(value) === withoutQuestionMark));
    if (managed) return { faqAnswer: managed.answer, topic: managed.category, mode: 'local' };

    const recommendation = SWBOT.courses.Recommendations.answer(text);
    if (recommendation) return recommendation;

    const faq = questions.find((item) => item.sample !== false && (
      FAQ_TOPICS[item.id]?.test(query)
      || (item.question
        ? Object.values(item.question).some((value) => normalizeQuestion(value) === withoutQuestionMark)
        : ['he', 'ar', 'en'].some((lang) => normalizeQuestion(t(`resources.${item.id}.question`, {}, lang)) === withoutQuestionMark))
      || query.includes(searchText(item.q.slice(0, 6)))
    ));
    if (faq) return { key: `resources.${faq.id}.answer`, sample: true };
    return { key: 'chat.answer.help' };
  }

  SWBOT.chat.Chat = {
    async send(text) {
      const trimmed = text.trim();
      const chat = SWBOT.cache.get().chat;
      if (!trimmed || trimmed.length > 600 || chat.some((message) => message.pending)) return;

      let reply;
      try {
        reply = answerFor(trimmed);
      } catch {
        reply = { key: 'chat.answer.error' };
      }

      const courseCodes = useAi && (reply.mode === 'local' || reply.key === 'chat.answer.help')
        ? SWBOT.courses.Recommendations.contextCodes(trimmed, reply).slice(0, 6)
        : [];
      const message = { role: 'bot', reply, feedback: null, mode: reply.mode || 'rule' };
      if (courseCodes.length) {
        message.pending = true;
        activeMessage = message;
      }
      SWBOT.cache.update((state) => {
        state.chat.push({ role: 'user', text: trimmed });
        state.chat.push(message);
        SWBOT.cache.recordChatQuestion(message);
      });

      if (!message.pending) return;
      const query = searchText(trimmed);
      let intent = reply.intent || 'overview';
      if (!reply.intent && /דריש|קדם|متطلب|سابق|prerequi/.test(query)) intent = 'prerequisites';
      else if (!reply.intent && /השוו|השווא|مقارن|قارن|compar/.test(query)) intent = 'comparison';
      const department = SWBOT.user.Auth.currentUser()?.department || null;
      const result = await SWBOT.api.aiExplanation({ language: SWBOT.i18n.lang(), intent, department, courseCodes });
      if (activeMessage !== message) return;
      activeMessage = null;
      if (SWBOT.cache.get().chat !== chat || !chat.includes(message)) return;
      SWBOT.cache.update(() => {
        message.pending = false;
        if (result) {
          message.ai = result;
          message.mode = 'ai';
        } else {
          message.aiUnavailable = true;
        }
        SWBOT.cache.recordChatOutcome(message);
      });
    },
    render(root) {
      const state = SWBOT.cache.get();
      const pending = state.chat.some((message) => message.pending);
      const latest = state.chat.at(-1);
      const previousLog = state.chat === renderedConversation ? root.querySelector('#chat-log') : null;
      const scrollTop = previousLog?.scrollTop ?? 0;
      const restoreInputs = previousLog ? preserveChatInputs(root) : null;
      const showLatest = !previousLog || latest !== renderedReply || pending !== renderedPending;
      const providerFinished = previousLog && latest === renderedReply && renderedPending && !pending;
      root.innerHTML = `
        <h1 class="${cls.h1} chat-page-title">${esc(t('chat.title'))}</h1>
        <div class="chat-layout">
          <section class="chat-thread" aria-labelledby="chat-history-title">
            <header class="chat-thread-heading">
              <h2 id="chat-history-title">${esc(t('chat.history'))}</h2>
            </header>
            <div id="chat-log" class="chat-transcript" role="log" aria-labelledby="chat-history-title" tabindex="0"></div>
            <div class="chat-composer">
              <div id="conversation-feedback" class="chat-topic-feedback"></div>
              <form id="chat-form" class="chat-composer-form">
                <input id="chat-input" maxlength="600" class="${cls.input}" placeholder="${esc(t('chat.placeholder'))}" aria-label="${esc(t('chat.input'))}" dir="auto" />
                <button class="${cls.btn}" type="submit" ${pending ? 'disabled' : ''}>${esc(t('chat.send'))}</button>
              </form>
            </div>
          </section>
          <aside class="chat-options" aria-labelledby="chat-options-title">
            <h2 id="chat-options-title">${esc(t('chat.responseOptions'))}</h2>
            <label class="chat-ai-option"><input id="chat-ai" type="checkbox" aria-describedby="chat-ai-privacy" ${useAi ? 'checked' : ''} />
              <span>${esc(t('chat.aiOptIn'))}</span>
            </label>
            <p id="chat-ai-privacy">${esc(t('chat.aiPrivacy'))}</p>
          </aside>
        </div>`;
      const log = root.querySelector('#chat-log');
      if (!state.chat.length) {
        log.classList.add('chat-transcript--empty');
        log.innerHTML = `<p class="chat-welcome">${esc(t('chat.welcome'))}</p>`;
      } else {
        SWBOT.chat.ChatHistory.render(log, state.chat);
      }
      SWBOT.chat.ConversationFeedback.render(root.querySelector('#conversation-feedback'), state.chat);
      root.querySelector('#chat-ai').onchange = (event) => { useAi = event.target.checked; };
      root.querySelector('#chat-form').onsubmit = (event) => {
        event.preventDefault();
        if (pending) return;
        const input = root.querySelector('#chat-input');
        const message = input.value;
        input.value = '';
        SWBOT.chat.Chat.send(message);
        root.querySelector('#chat-input')?.focus({ preventScroll: true });
      };
      restoreInputs?.();
      if (showLatest) showLatestTurn(log, providerFinished);
      else log.scrollTop = scrollTop;
      renderedConversation = state.chat;
      renderedReply = latest;
      renderedPending = pending;
    },
  };
})();
