window.SWBOT = window.SWBOT || {};

(function () {
  const { searchText, courseName } = SWBOT.i18n;
  SWBOT.courses = SWBOT.courses || {};
  const scopedEvidence = new Set(['verified-official', 'cached-official']);
  const officialHosts = new Set(['w3.braude.ac.il', 'info.braude.ac.il', 'braude.ac.il']);

  const intents = {
    requirements: /(?:דרישות|תנאי|קורסי) (?:ה)?קדם|(?:ال)?متطلبات (?:ال)?(?:سابقة|مسبقة)|متطلبات (?:المساق|المقرر)|(?:pre|co)requisites?/i,
    details: /(?:מידע על|פרטי |ספר\S* לי על|מהו? הקורס|כמה נקודות).*(?:קורס|\d{4,8})|(?:معلومات عن|تفاصيل|حدثني عن|كم ساعة).*(?:مساق|مقرر|\d{4,8})|(?:tell me about|details for|how many credits).*(?:course|\d{4,8})/i,
    comparison: /(?:השווה|השווא|הבדל בין)|(?:قارن|مقارن|الفرق بين)|compar(?:e|ison)|difference between/i,
    recommendation: /המלצ|להמליץ|[תמ]מלי[צץ]|כדאי|מה (?:לקחת|אפשר ללמוד|אני (?:יכול|יכולה) ללמוד)|קורסים פתוחים|(?:تنصح|انصح|اقترح|اقتراح|توصي|توصية|ترشيح|اوص|ماذا يمكنني (?:اخذ|دراسة))|(?:recommend|suggest|what (?:should|can) i take)/i,
    courses: /קורס(?:ים|י)?|مساق|مقرر|المواد|(?:^|\s)مواد|courses?|modules?/i,
    courseQuestion: /(?:אילו|איזה|מה|יש|מחפש|מחפשת|רשימת).{0,24}קורס|(?:اي|ما|شو|اريد|اعطني).{0,26}(?:مساق|مقرر|المواد)|(?:what|which|list|show).{0,18}(?:courses?|modules?)/i,
    semesterQuestion: /^(?:ו?מה (?:יש|נלמד|לומדים)|ماذا (?:ندرس|يوجد)|شو في|what(?:s| is| are) (?:available|offered))/i,
    required: /(?:קורס(?:י|ים)? (?:ה)?חובה|חובות לתואר)|(?:مساق|مقرر)(?:ات)? (?:ال)?(?:الزامية|اجبارية|الزامي|اجباري)|required courses/i,
    elective: /קורס(?:י)? (?:ה)?בחירה|(?:مساق|مقرر)(?:ات)? (?:ال)?اختياري|elective/i,
    missing: /חסר|נותר|باق|متبقي|تنقص|remaining|missing|left to take/i,
    workload: /(?:רוצה|יעד|עד|בערך|מערכת של|מקסימום).*(?:נקודות(?: זכות)?|נז)|(?:اريد|حوالي|حتى|اقصى|يزيد|عبء).*(?:ساعات? معتمدة|ساعة معتمدة|نقاط دراسية)|(?:target|around|about|up to|want|at most).*(?:credits?|credit hours?)/i,
    scenario: /(?:אם )?(?:לא עברתי|נכשלתי|עברתי)|(?:اذا )?(?:لم انجح|ما نجحت|رسبت|نجحت|اجتزت)|(?:if i |i )?(?:did(?: not|n't) pass|passed|failed)/i,
    failed: /לא עברתי|נכשלתי|لم انجح|ما نجحت|رسبت|did(?: not|n't) pass|failed/i,
    followUp: /^(?:ו?(?:מה עם|מה לגבי|איך לגבי)|ואם|ומה אם|ומה|(?:و)?(?:ماذا عن|ما رايك|بالنسبة|لو)|(?:and|what about|how about|what if)\b)/i,
    courseReference: /שלו|שלה|הקורס הזה|هذا المساق|هذا المقرر|متطلباته|\b(?:its|this course|that course)\b/i,
  };
  const intentNames = new Set(['recommendations', 'prerequisites', 'comparison', 'overview']);
  const awaitingNames = new Set(['semester', 'credits', 'course', 'comparison']);
  const courseTypes = new Set(['required', 'elective']);
  const scenarioResults = new Set(['passed', 'failed']);
  const semesterWords = [
    /^(?:ה?ראשו(?:ן|נה)|(?:ال)?اول(?:ى|ي)?|first)$/,
    /^(?:ה?שני(?:ה|יה)?|(?:ال)?ثان(?:ي|ية)|second)$/,
    /^(?:ה?שלישי(?:ת)?|(?:ال)?ثال(?:ث|ثة)|(?:ال)?تالت|third)$/,
    /^(?:ה?רביעי(?:ת)?|(?:ال)?راب(?:ع|عة)|fourth)$/,
    /^(?:ה?חמישי(?:ת)?|(?:ال)?خام(?:س|سة)|fifth)$/,
    /^(?:ה?שישי(?:ת)?|(?:ال)?ساد(?:س|سة)|sixth)$/,
    /^(?:ה?שביעי(?:ת)?|(?:ال)?ساب(?:ع|عة)|seventh)$/,
    /^(?:ה?שמיני(?:ת)?|(?:ال)?ثام(?:ن|نة)|eighth)$/,
    /^(?:ה?תשיעי(?:ת)?|(?:ال)?تاس(?:ع|عة)|ninth)$/,
    /^(?:ה?עשירי(?:ת)?|(?:ال)?عاش(?:ر|رة)|tenth)$/,
  ];
  const semesterTerm = /(?:סמסטר|(?:ال|لل)?فصل|(?:ال)?ترم|semester|term)(?=$|[^\p{L}])/giu;
  const creditUnit = '(?:נקודות(?: זכות)?|נקודת זכות|נז|نقاط دراسية|ساعات معتمدة|ساعة معتمدة|credits?(?: hours?)?)';
  const explicitCredits = new RegExp('(?:^|[^\\d.])(-?\\d+(?:\\.\\d+)?)\\s*' + creditUnit + '(?=$|[^\\p{L}])', 'iu');

  function normalized(value) {
    return searchText(value).replace(/\p{Cf}/gu, '').replace(/٫/g, '.').replace(/[־‑–—]/g, ' ');
  }

  function semesterValue(value) {
    const term = value.toLowerCase();
    const number = /^(-?\d+)(?:st|nd|rd|th)?$/.exec(term);
    if (number) return Number(number[1]);
    if (/^(?:הבא|הבאה|הקרוב|(?:ال)?(?:قادم|مقبل|تالي)|next)$/.test(term)) return 'next';
    if (/^(?:הנוכחי|הזה|(?:ال)?حالي|(?:ال)?راهن|current|this)$/.test(term)) return 'current';
    const index = semesterWords.findIndex((pattern) => pattern.test(term));
    return index < 0 ? undefined : index + 1;
  }

  function semesterIn(query) {
    for (const match of query.matchAll(semesterTerm)) {
      const after = query.slice(match.index + match[0].length)
        .replace(/^[\s:()]+/, '').replace(/^(?:(?:الدراسي|מספר|رقم|number)\s+)+/i, '');
      const value = semesterValue(after.match(/^-?[\p{L}\d]+/u)?.[0] || '');
      if (value !== undefined) return value;
      const previousWord = query.slice(0, match.index).trim().match(/[\p{L}\d]+$/u)?.[0] || '';
      const preceding = semesterValue(previousWord);
      if (preceding !== undefined && (preceding === 'next' || preceding === 'current' || /\p{L}/u.test(previousWord))) return preceding;
    }
    return undefined;
  }

  function isSemester(value) {
    return value === 'next' || value === 'current' || (Number.isInteger(value) && value >= 1 && value <= 12);
  }

  function isCredits(value) {
    return Number.isFinite(value) && value > 0 && value <= 60;
  }

  function validCode(value) {
    return typeof value === 'string' && /^\d{4,8}$/.test(value);
  }

  function semanticFields(input) {
    if (!input || !intentNames.has(input.intent)) return {};
    const contract = { intent: input.intent };
    if (isSemester(input.semester)) contract.semester = input.semester;
    if (isCredits(input.credits)) contract.credits = input.credits;
    if (courseTypes.has(input.courseType)) contract.courseType = input.courseType;
    if (Array.isArray(input.courseCodes)) contract.courseCodes = [...new Set(input.courseCodes.filter(validCode))].slice(0, 6);
    if (scenarioResults.has(input.scenario?.result)) {
      contract.scenario = { result: input.scenario.result };
      if (validCode(input.scenario.courseCode)) contract.scenario.courseCode = input.scenario.courseCode;
    }
    if (awaitingNames.has(input.awaiting)) contract.awaiting = input.awaiting;
    return contract;
  }

  function conversationContext(history) {
    const recent = Array.isArray(history) ? history.findLast((message) => message?.role === 'bot') : null;
    return semanticFields(recent?.reply?.conversation);
  }

  function sourceUrl(value) {
    try {
      const url = new URL(value);
      if (url.protocol === 'https:' && officialHosts.has(url.hostname) && !url.username && !url.password && !url.port) {
        return url.href;
      }
    } catch { /* Ignore malformed source URLs. */ }
    return null;
  }

  function scopedRecords(courses, department, requestedYear) {
    const rows = courses.flatMap((course) => (course.curricula || [])
      .filter((record) => record.department === department && scopedEvidence.has(record.verificationStatus) && sourceUrl(record.sourceUrl))
      .map((record) => ({ course, record })));
    const year = requestedYear || rows.map(({ record }) => record.academicYear).filter(Boolean).sort().at(-1);
    return { year, rows: rows.filter(({ record }) => record.academicYear === year) };
  }

  function hasCourseName(course, text) {
    return ['he', 'ar', 'en'].some((lang) => {
      const name = normalized(courseName(course, lang));
      return name.length >= 4 && text.includes(name);
    });
  }

  function findMention(rows, text) {
    const codes = new Set(text.match(/\b\d{4,8}\b/g));
    const direct = rows.filter(({ course }) => codes.has(course.code));
    if (direct.length === 1) return direct[0];
    const full = rows.filter(({ course }) => hasCourseName(course, text));
    if (full.length === 1) return full[0];
    const short = rows.filter(({ course }) => ['he', 'ar', 'en'].some((lang) => {
      const beginning = normalized(courseName(course, lang)).split(/\s+/).slice(0, 2).join(' ');
      return beginning.includes(' ') && beginning.length >= 7 && text.includes(beginning);
    }));
    return short.length === 1 ? short[0] : null;
  }

  function findMany(rows, text) {
    const codes = new Set(text.match(/\b\d{4,8}\b/g));
    return rows.filter(({ course }) => codes.has(course.code) || hasCourseName(course, text)).slice(0, 6);
  }

  function matchesInterest(course, record, interest) {
    if (!interest) return false;
    const candidates = [interest];
    if (/בינה מלאכותית|الذكاء الاصطناعي|artificial intelligence/.test(interest)) {
      candidates.push('בינה מלאכותית', 'الذكاء الاصطناعي', 'artificial intelligence');
    }
    const description = normalized(record.description ?? course.description);
    return candidates.some((candidate) => hasCourseName(course, candidate) ||
      description.includes(candidate) ||
      ['he', 'ar', 'en'].some((lang) => normalized(courseName(course, lang)).includes(candidate)));
  }

  function requirements(codes) {
    return Array.isArray(codes) && codes.every((code) => /^\d{4,8}$/.test(String(code))) ? codes.map(String) : null;
  }

  function checks(record, progress, planned) {
    const prerequisites = requirements(record.prerequisites);
    const corequisites = requirements(record.corequisites);
    const needsEvidence = [...(prerequisites || []), ...(corequisites || []).filter((code) => !planned.has(code))];
    const unmet = needsEvidence.filter((code) => progress[code] !== 'passed' && progress[code] !== 'completed');
    const incomplete = prerequisites === null || corequisites === null ||
      needsEvidence.some((code) => progress[code] === 'completed');
    return {
      prerequisites,
      corequisites,
      unmet: [...new Set(unmet)],
      eligibility: unmet.length ? 'blocked' : incomplete ? 'unknown' : 'eligible',
    };
  }

  function evaluate(rows, {
    progress = {}, planned = new Set(), gradeOnly = new Set(), semester,
    required = false, elective = false, interest = '', credits = null, scheduledCredits, target,
  }) {
    const results = [];
    for (const { course, record } of rows) {
      const { code } = course;
      const status = progress[code];
      const failed = status === 'failed';
      const inSemester = record.semester === semester ||
        ((required || failed) && Number.isInteger(record.semester) && record.semester < semester) ||
        (elective && record.semester === null);
      if (target && target !== code) continue;
      if (!target && (!inSemester || status === 'passed' || status === 'completed' ||
        (!required && planned.has(code)) || (required && record.elective !== false) ||
        (elective && record.elective !== true))) continue;

      const relevant = matchesInterest(course, record, interest);
      results.push({
        code,
        department: record.department,
        academicYear: record.academicYear,
        credits: Number.isFinite(record.credits) && record.credits >= 0 ? record.credits : null,
        semester: record.semester ?? null,
        elective: typeof record.elective === 'boolean' ? record.elective : null,
        sourceUrl: sourceUrl(record.sourceUrl),
        verificationStatus: record.verificationStatus,
        originalRequirements: typeof record.requirementsText === 'string' && record.requirementsText.trim()
          ? record.requirementsText.trim() : null,
        ...checks(record, progress, planned),
        availability: 'unverified',
        reason: target ? 'course' : failed ? 'failed' : relevant ? 'interest' : record.elective === false ? 'required' : 'semester',
        planned: planned.has(code),
        gradeOnly: gradeOnly.has(code) && !planned.has(code) && !status,
      });
    }

    const eligibilityRank = { eligible: 0, unknown: 1, blocked: 2 };
    const reasonRank = { failed: 0, interest: 1, required: 2, semester: 3, course: 0 };
    results.sort((a, b) => eligibilityRank[a.eligibility] - eligibilityRank[b.eligibility] ||
      reasonRank[a.reason] - reasonRank[b.reason] || a.code.localeCompare(b.code, 'en'));
    if (credits === null || target) return results.slice(0, 6);

    const plannedCredits = scheduledCredits ?? [...planned].map((code) => rows.find(({ course }) => course.code === code)?.record.credits);
    const knowPlanned = plannedCredits.every((value) => Number.isFinite(value) && value >= 0);
    let remaining = knowPlanned ? credits - plannedCredits.reduce((sum, value) => sum + value, 0) : null;
    const fitted = [];
    const unverified = [];
    for (const result of results) {
      if (remaining !== null && result.credits !== null && result.eligibility === 'eligible' && !result.planned) {
        if (result.credits <= remaining) {
          fitted.push(result);
          remaining -= result.credits;
        }
      } else {
        unverified.push({ ...result, workloadUnknown: true });
      }
    }
    return [...fitted, ...unverified].slice(0, 6);
  }

  function localReply(key, extra = {}) {
    return { key: 'recommend.' + key, mode: 'local', topic: 'course-recommendations', ...extra };
  }

  function currentRows() {
    const profile = SWBOT.user.Auth.currentUser();
    const academics = SWBOT.user.Auth.academics();
    const scope = profile?.role === 'student'
      ? scopedRecords(SWBOT.api.courses(), profile.department, academics.preferences.curriculumYear)
      : { rows: [], year: null };
    return { profile, academics, ...scope };
  }

  function courseMentions(rows, query) {
    const codes = findMany(rows, query).map(({ course }) => course.code);
    if (codes.length) return codes;
    const exact = findMention(rows, query);
    return exact ? [exact.course.code] : [];
  }

  function localRequest(text, context, rows) {
    const query = normalized(text);
    const statement = query.replace(/[.!?؟،,]+$/, '').trim();
    if (!statement) return null;
    const continuation = intents.followUp.test(query) || /^(?:ו(?:אילו|איזה|רק)|و(?:اي|ما)|only\b)/i.test(query);
    const bare = statement.replace(/^(?:ו?מה (?:עם|לגבי)|ואם|و?ماذا عن|what about|how about|and)\s+/i, '');
    const bounded = /^(?:(?:עד|בערך|حوالي|حتى|up to|at most|about|around)\s+)?(-?\d+(?:\.\d+)?)$/.exec(bare);
    const rawCredits = explicitCredits.exec(query);
    const workload = intents.workload.test(query) || Boolean(rawCredits &&
      (new RegExp('^-?\\d+(?:\\.\\d+)?\\s*' + creditUnit + '$', 'iu').test(statement) || continuation));
    const waitingCredits = context.awaiting === 'credits' && Boolean(bounded);
    const creditFollowUp = waitingCredits || (context.intent === 'recommendations' && (workload || (continuation && /^(?:עד|حتى|up to|at most)\s+/i.test(bare))));
    const shortSemester = !creditFollowUp && (context.awaiting === 'semester' || context.intent === 'recommendations' || continuation)
      ? semesterValue(bare) : undefined;
    const semester = semesterIn(query) ?? shortSemester;

    const requirement = intents.requirements.test(query);
    const comparison = intents.comparison.test(query);
    const scenario = intents.scenario.exec(query);
    const planFollowUp = continuation && context.intent === 'recommendations';
    const required = (intents.required.test(query) &&
      (intents.missing.test(query) || intents.courseQuestion.test(query) || intents.recommendation.test(query))) ||
      (planFollowUp && /חובה|الزامي|اجباري|required|compulsory/i.test(query));
    const elective = intents.elective.test(query) || (planFollowUp && /בחירה|اختياري|elective/i.test(query));
    const courseSignals = courseMentions(rows, query);
    // The FAQ explains course types. The comparison engine needs individual courses.
    if (comparison && semester === undefined && courseSignals.length < 2 &&
      /חובה|الزامي|اجباري|required|compulsory/i.test(query) && /בחירה|اختياري|elective/i.test(query)) return null;
    const wantsPlan = workload || Boolean(scenario) || required || intents.recommendation.test(query) ||
      (semester !== undefined && (intents.courses.test(query) || intents.semesterQuestion.test(query) || continuation ||
        /^-?\d+$/.test(bare) || semesterValue(bare) !== undefined)) ||
      intents.courseQuestion.test(query) ||
      (planFollowUp && (creditFollowUp || elective || semester !== undefined));
    const detail = intents.details.test(query) || (validCode(statement) && !context.awaiting) ||
      (courseSignals.length > 0 && (continuation || context.awaiting === 'course') && !context.scenario);
    const pendingAnswer = Boolean(context.awaiting) && !requirement && !comparison &&
      (creditFollowUp || shortSemester !== undefined || semester !== undefined ||
        ((context.awaiting === 'course' || context.awaiting === 'comparison') && courseSignals.length));
    const sameTopic = continuation || pendingAnswer || creditFollowUp ||
      (shortSemester !== undefined && context.intent === 'recommendations') ||
      (!courseSignals.length && (requirement || detail) &&
        (intents.courseReference.test(query) || context.courseCodes?.length === 1));

    let intent;
    if (requirement) intent = 'prerequisites';
    else if (comparison) intent = 'comparison';
    else if (pendingAnswer) intent = context.intent;
    else if (wantsPlan || (creditFollowUp && bounded)) intent = 'recommendations';
    else if (detail) intent = 'overview';
    else return null;
    if (!intent) return null;

    const previous = sameTopic ? context : {};
    const request = { ...previous, intent };
    delete request.awaiting;
    if (semester !== undefined) request.semester = semester;
    if (rawCredits && (workload || creditFollowUp)) request.credits = Number(rawCredits[1]);
    else if (bounded && creditFollowUp) request.credits = Number(bounded[1]);
    else if (workload) request.creditsMissing = true;
    if (required || elective) request.courseType = required ? 'required' : 'elective';

    if (comparison || intent === 'comparison') {
      request.courseCodes = [...new Set([...(pendingAnswer ? context.courseCodes || [] : []), ...courseSignals])];
    } else if (intent === 'prerequisites' || intent === 'overview') {
      request.courseCodes = courseSignals.length ? courseSignals : previous.courseCodes;
    } else if (semester !== undefined || workload || scenario) {
      // Displayed courses from a previous term aren't the scope of a new recommendation.
      delete request.courseCodes;
    }

    if (scenario && intent === 'recommendations') {
      const afterOutcome = query.slice(scenario.index + scenario[0].length).split(/[,،;؛؟?]/, 1)[0];
      const course = findMention(rows, afterOutcome);
      request.scenario = { result: intents.failed.test(scenario[0]) ? 'failed' : 'passed', courseCode: course?.course.code };
    } else if (pendingAnswer && context.scenario && context.awaiting === 'course' && courseSignals.length === 1) {
      request.scenario = { ...context.scenario, courseCode: courseSignals[0] };
    }
    const interest = query.match(/(?:מתעניינ\S* ב|מעניין אותי |مهتم(?:ة)? ب|interested in )([^؟?.,!]+)[؟?.,!]?$/i);
    request.interest = interest?.[1]?.trim();
    return request;
  }

  function resolveRequest(request, { profile, academics, rows, year }) {
    const base = semanticFields(request);
    const reply = (key, extra = {}, awaiting) => localReply(key, {
      conversation: { ...base, ...(awaiting ? { awaiting } : {}) },
      ...extra,
    });
    if (!profile?.department || !Number.isInteger(profile.semester)) return reply('scope');
    if (!rows.length) return reply('noCatalog');
    const requested = new Set(request.courseCodes || []);
    const knownCodes = [...requested].filter((code) => rows.some(({ course }) => course.code === code));
    const state = SWBOT.cache.get();
    const schedule = Object.entries(state.scheduleCourses);
    const planned = new Set(schedule.map(([code]) => code));
    const progress = { ...academics.progress };

    if (request.intent === 'comparison') {
      if (knownCodes.length < 2) return reply('askComparison', {}, 'comparison');
      const recommendations = knownCodes.slice(0, 6).flatMap((code) => evaluate(rows, { progress, planned, target: code }));
      base.courseCodes = recommendations.map(({ code }) => code);
      return reply('comparison', { params: { year }, intent: 'comparison', recommendations });
    }

    const detail = request.intent === 'prerequisites' || request.intent === 'overview';
    if (detail && knownCodes.length !== 1) return reply('askCourse', {}, 'course');
    if (!detail && request.scenario) {
      const { result, courseCode } = request.scenario;
      if (!rows.some(({ course }) => course.code === courseCode)) {
        return reply(result === 'failed' ? 'askFailedCourse' : 'askPassedCourse', {}, 'course');
      }
      progress[courseCode] = result;
    }

    const semester = request.semester === 'next' ? profile.semester + 1
      : request.semester === 'current' || request.semester === undefined ? profile.semester
        : request.semester;
    const program = SWBOT.api.academicPrograms?.().find((item) => item.department === profile.department && item.academicYear === year);
    const study = SWBOT.user.Auth.studyOptions(profile.department);
    if (!detail && (!study.semesters.includes(semester) || (program?.semesters && semester > program.semesters))) {
      return reply('askSemester', {}, 'semester');
    }
    if (!detail) base.semester = semester;

    const credits = detail ? null : request.credits ?? academics.preferences.credits;
    if (!detail && (request.creditsMissing || (credits !== null && !isCredits(credits)))) {
      return reply('askCredits', {}, 'credits');
    }
    if (credits !== null) base.credits = credits;

    const required = request.courseType === 'required';
    const recommendations = evaluate(rows, {
      semester,
      required,
      elective: request.courseType === 'elective',
      progress,
      planned,
      scheduledCredits: schedule.map(([code, { curriculumScope }]) => SWBOT.api.curriculum(
        code, curriculumScope?.department ?? profile.department, curriculumScope?.academicYear ?? year,
      )?.credits),
      gradeOnly: new Set(Object.keys(state.gradeCourses)),
      interest: request.interest || normalized(academics.preferences.interest),
      credits,
      target: detail ? knownCodes[0] : null,
    });
    if (!recommendations.length) return reply(credits === null ? 'noMatches' : 'noWithinWorkload');
    base.courseCodes = recommendations.map(({ code }) => code);
    return reply(detail ? 'course' : required ? 'requiredPlan' : 'plan', {
      params: { year, semester },
      intent: request.intent,
      recommendations,
      recommendationNotes: [
        ...(!detail && request.scenario ? [{ key: 'recommend.scenario' }] : []),
        ...(credits !== null && !detail ? [{ key: 'recommend.workload', params: { credits } }] : []),
      ],
    });
  }

  SWBOT.courses.Recommendations = {
    evaluate,
    conversationContext,
    answer(text, history = []) {
      const scope = currentRows();
      const request = localRequest(text, conversationContext(history), scope.rows);
      return request ? resolveRequest(request, scope) : null;
    },
    answerInterpreted(interpretation, history = []) {
      const fields = semanticFields(interpretation);
      if (!fields.intent) return null;
      const context = conversationContext(history);
      const previous = context.intent === fields.intent ? context : {};
      const request = { ...previous, ...fields };
      delete request.awaiting;
      return resolveRequest(request, currentRows());
    },
    contextCodes(text, reply) {
      if (reply?.recommendations?.length) return reply.recommendations.slice(0, 6).map(({ code }) => code);
      const { rows } = currentRows();
      return courseMentions(rows, normalized(text));
    },
  };
})();
