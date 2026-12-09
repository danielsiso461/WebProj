window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, searchText } = SWBOT.i18n;
  SWBOT.chat = SWBOT.chat || {};

  let useAi = false;
  let activeMessage = null;
  let connection = 'checking';
  let renderedConversation = null;
  let renderedReply = null;
  let renderedPending = false;
  let adminScope = {};
  let scopeBoundary = null;

  function canUseAi() {
    return connection === 'untested' || connection === 'connected' || connection === 'unavailable';
  }

  function adminOptions(pending, diagnosticsOpen) {
    const departments = SWBOT.user.Auth.departments;
    return `
      <fieldset class="chat-admin-scope" ${pending ? 'disabled' : ''}>
        <legend>${esc(t('chat.scope.title'))}</legend>
        <label for="chat-scope-department">${esc(t('auth.department'))}</label>
        <select id="chat-scope-department" class="${cls.input}">
          <option value="">${esc(t('chat.scope.selectDepartment'))}</option>
          ${departments.map((department) => `<option value="${esc(department)}"
            ${adminScope.department === department ? 'selected' : ''}>${esc(t('department.' + department))}</option>`).join('')}
        </select>
        <label for="chat-scope-semester">${esc(t('academic.semesterLabel'))}</label>
        <select id="chat-scope-semester" class="${cls.input}"></select>
      </fieldset>
      <details id="chat-ai-diagnostics" class="chat-ai-diagnostics" ${diagnosticsOpen ? 'open' : ''}>
        <summary>${esc(t('chat.diagnostics.title'))}</summary>
        <dl id="chat-ai-diagnostic-values"></dl>
      </details>`;
  }

  function bindAdminScope(root) {
    const department = root.querySelector('#chat-scope-department');
    const semester = root.querySelector('#chat-scope-semester');
    if (!department || !semester) return;
    const renderSemesters = () => {
      const semesters = SWBOT.user.Auth.studyOptions(adminScope.department).semesters;
      const limit = SWBOT.api.academicPrograms().find((program) => program.department === adminScope.department)?.semesters;
      semester.innerHTML = `<option value="">${esc(t('chat.scope.selectSemester'))}</option>` +
        semesters.filter((number) => !limit || number <= limit).map((number) => (
          `<option value="${number}" ${number === adminScope.semester ? 'selected' : ''}>${esc(SWBOT.i18n.number(number))}</option>`
        )).join('');
      semester.disabled = !adminScope.department;
    };
    const startNewScope = () => {
      const chat = SWBOT.cache.get().chat;
      scopeBoundary = { chat, offset: chat.length };
    };
    department.onchange = () => {
      adminScope = { department: department.value || undefined };
      startNewScope();
      renderSemesters();
    };
    semester.onchange = () => {
      adminScope.semester = semester.value ? Number(semester.value) : undefined;
      startNewScope();
    };
    renderSemesters();
  }

  function diagnosticValues(details, state) {
    const none = t('chat.diagnostics.none');
    const success = details?.lastSuccess ? new Date(details.lastSuccess) : null;
    const date = success && Number.isFinite(success.valueOf()) ? new Intl.DateTimeFormat(SWBOT.i18n.lang(), {
      dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jerusalem',
    }).format(success) : none;
    const error = details?.lastError;
    const errorText = error ? [
      error.code,
      Number.isInteger(error.httpStatus) ? 'HTTP ' + error.httpStatus : '',
      Number.isInteger(error.proxyStatus) ? 'Proxy HTTP ' + error.proxyStatus : '',
    ].filter(Boolean).join(' · ') : none;
    return [
      ['provider', details?.provider === 'gemini' ? 'Gemini' : none],
      ['model', details?.model || none],
      ['status', t('chat.aiStatus.' + state)],
      ['lastSuccess', date],
      ['error', errorText],
      ['fallback', t(!useAi || details?.fallback !== false ? 'chat.diagnostics.active' : 'chat.diagnostics.ready')],
    ].map(([key, value]) => (
      `<div><dt>${esc(t('chat.diagnostics.' + key))}</dt><dd data-ai-diagnostic="${key}"><bdi>${esc(value)}</bdi></dd></div>`
    )).join('');
  }

  function renderAiStatus(root, pending) {
    const checkbox = root.querySelector('#chat-ai');
    const status = root.querySelector('#chat-ai-status');
    const diagnostics = root.querySelector('#chat-ai-diagnostic-values');
    let details = null;
    const update = () => {
      checkbox.disabled = pending || !canUseAi();
      checkbox.checked = useAi;
      status.dataset.state = connection;
      status.textContent = t('chat.aiStatus.' + connection);
      if (diagnostics) diagnostics.innerHTML = diagnosticValues(details, connection);
    };
    checkbox.onchange = (event) => { useAi = event.target.checked; update(); };
    update();
    SWBOT.api.aiStatus({ details: Boolean(diagnostics) }).then((result) => {
      if (!status.isConnected) return;
      details = diagnostics ? result : null;
      connection = diagnostics ? result.state : result;
      if (!canUseAi()) useAi = false;
      update();
    });
  }

  function academicQuestion(text, profile) {
    let question = text.replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[redacted]');
    // Remove the current profile identifiers in any commonly entered numeral form.
    const studentId = profile?.studentId;
    if (/^\d+$/.test(studentId || '')) {
      const digits = [...studentId].map((digit) => {
        const number = Number(digit);
        return `[${digit}${String.fromCodePoint(0x660 + number)}${String.fromCodePoint(0x6f0 + number)}]`;
      }).join('');
      question = question.replace(new RegExp(`(?<![0-9٠-٩۰-۹])${digits}(?![0-9٠-٩۰-۹])`, 'g'), '[redacted]');
    }
    for (const value of new Set([profile?.name, profile?.username])) {
      if (!value || value.length < 3) continue;
      const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      question = question.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'giu'), '[redacted]');
    }
    return question.slice(0, 480);
  }
  SWBOT.bus.on('auth:changed', () => {
    useAi = false;
    if (activeMessage) {
      activeMessage.pending = false;
      SWBOT.cache.recordChatOutcome(activeMessage);
    }
    activeMessage = null;
    renderedConversation = null;
    adminScope = {};
    scopeBoundary = null;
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
    const response = providerFinished ? lastTurn?.querySelector('.chat-ai-answer') : null;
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

  function answerFor(text, history, scope) {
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

    const recommendation = SWBOT.courses.Recommendations.answer(text, history, { scope });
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
      const state = SWBOT.cache.get();
      const chat = state.chat;
      if (!trimmed || trimmed.length > 600 || chat.some((message) => message.pending)) return;

      const profile = SWBOT.user.Auth.currentUser();
      const scope = profile?.role === 'admin' ? { ...adminScope } : undefined;
      const department = scope?.department ?? profile?.department;
      const scopeStart = scopeBoundary?.chat === chat ? scopeBoundary.offset : 0;
      const history = chat.slice(Math.max(scopeStart, state.topicFeedback?.through ?? 0));
      const recommendations = SWBOT.courses.Recommendations;
      let reply;
      try {
        reply = answerFor(trimmed, history, scope);
      } catch {
        reply = { key: 'chat.answer.error' };
      }

      const askAi = department && useAi && canUseAi() && (reply.key === 'chat.answer.help' || Boolean(reply.conversation));
      const message = { role: 'bot', reply, feedback: null, mode: reply.mode || 'rule' };
      const context = askAi ? recommendations.conversationContext(history, { scope }) : null;
      if (askAi) {
        message.pending = true;
        activeMessage = message;
      }
      SWBOT.cache.update((state) => {
        state.chat.push({ role: 'user', text: trimmed });
        state.chat.push(message);
        SWBOT.cache.recordChatQuestion(message);
      });

      if (!askAi) return;
      const isCurrent = () => activeMessage === message && SWBOT.cache.get().chat === chat && chat.includes(message);
      const language = SWBOT.i18n.lang();
      let inferred;
      let interpreted;
      let explanation;
      let explanationRequested = false;
      try {
        inferred = await SWBOT.api.aiInterpretation({
          language, department, question: academicQuestion(trimmed, profile),
          context: context?.intent ? context : undefined,
        });
        if (!isCurrent()) return;

        if (inferred?.interpretation && !reply.recommendations?.length) {
          // Resolve the interpreted intent against the same local academic rules.
          interpreted = recommendations.answerInterpreted(inferred.interpretation, history, { text: trimmed, scope });
          if (interpreted?.recommendations?.length || (interpreted && reply.key === 'chat.answer.help')) {
            reply = interpreted;
          }
        }
        const courseCodes = reply.recommendations?.slice(0, 6).map(({ code }) => code);
        if (inferred && courseCodes?.length && reply.intent) {
          explanationRequested = true;
          explanation = await SWBOT.api.aiExplanation({ language, department, intent: reply.intent, courseCodes });
        }
      } catch {
        inferred = null;
      }
      if (!isCurrent()) return;

      activeMessage = null;
      SWBOT.cache.update(() => {
        message.pending = false;
        message.reply = reply;
        message.mode = reply.mode || 'rule';
        if (interpreted && interpreted === reply && inferred?.provider === 'gemini') message.aiInterpreted = true;
        if (explanation) {
          message.ai = explanation;
          message.mode = 'ai';
        } else if (!inferred || explanationRequested) {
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
      const isAdmin = SWBOT.user.Auth.currentUser()?.role === 'admin';
      const diagnosticsOpen = previousLog && root.querySelector('#chat-ai-diagnostics')?.open;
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
            <label class="chat-ai-option"><input id="chat-ai" type="checkbox" aria-describedby="chat-ai-privacy chat-ai-status" ${useAi ? 'checked' : ''} />
              <span>${esc(t('chat.aiOptIn'))}</span>
            </label>
            <p id="chat-ai-status" class="chat-response-status" role="status"></p>
            <p id="chat-ai-privacy">${esc(t('chat.aiPrivacy'))}</p>
            ${isAdmin ? adminOptions(pending, diagnosticsOpen) : ''}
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
      renderAiStatus(root, pending);
      if (isAdmin) bindAdminScope(root);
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
