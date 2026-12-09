window.SWBOT = window.SWBOT || {};

(function () {
  const { searchText, courseName } = SWBOT.i18n;
  SWBOT.courses = SWBOT.courses || {};
  const scopedEvidence = new Set(['verified-official', 'cached-official']);
  const officialHosts = new Set(['w3.braude.ac.il', 'info.braude.ac.il', 'braude.ac.il']);

  const intents = {
    requirements: /(?:דרישות|תנאי|קורסי) קדם|متطلبات (?:سابقة|المساق)|(?:pre|co)requisites?/i,
    details: /(?:מידע על|פרטי |ספר\S* לי על|מהו? הקורס|כמה נקודות).*(?:קורס|\d{4,8})|(?:معلومات عن|تفاصيل|حدثني عن|كم ساعة).*(?:مساق|مقرر|\d{4,8})|(?:tell me about|details for|how many credits).*(?:course|\d{4,8})/i,
    comparison: /(?:השווה|השווא|הבדל בין)|(?:قارن|مقارن|الفرق بين)|compar(?:e|ison)|difference between/i,
    recommendation: /(?:תמליצ|ממליצ|כדאי|מה כדאי|מה לקחת|אילו קורסים|איזה קורס|קורסים פתוחים)|(?:تنصح|انصح|اقترح|توصي|اوص|اي (?:المساقات|مساق|مقرر|المقررات)|ما (?:المساقات|المقررات))|(?:recommend|suggest|what courses|which course|what (?:should|can) i take)/i,
    required: /(?:קורסי? חובה|חובות לתואר)|(?:المساقات|مساقات|المقررات|مقررات) (?:ال)?(?:الزامية|اجبارية)|required courses/i,
    elective: /קורס(?:י)? בחירה|(?:مساق|مقرر)(?:ات)? (?:ال)?اختياري|elective/i,
    missing: /חסר|נותר|باق|متبقي|تنقص|remaining|missing|left to take/i,
    next: /סמסטר הבא|(?:الفصل|للفصل) (?:الدراسي )?القادم|next (?:semester|term)/i,
    workload: /(?:רוצ|יעד|עד|בערך|מערכת של|כ־).*(?:נקודות זכות|נז)|(?:اريد|حوالي|حتى|عبء).*(?:ساعات معتمدة|ساعة معتمدة|نقاط دراسية)|(?:target|around|about|up to|want).*(?:credits?|credit hours?)/i,
    scenario: /(?:אם (?:לא )?עברתי|לא עברתי|(?:اذا )?(?:لم انجح|رسبت|نجحت|اجتزت)|(?:if i )?(?:did(?: not|n't) pass|passed|failed))\s+(?:את |في |بمساق |the course )?/i,
    failed: /לא עברתי|لم انجح|رسبت|did(?: not|n't) pass|failed/i,
  };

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
      const name = searchText(courseName(course, lang));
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
      const beginning = searchText(courseName(course, lang)).split(/\s+/).slice(0, 2).join(' ');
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
    const description = searchText(record.description ?? course.description);
    return candidates.some((candidate) => hasCourseName(course, candidate) ||
      description.includes(candidate) ||
      ['he', 'ar', 'en'].some((lang) => searchText(courseName(course, lang)).includes(candidate)));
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

  SWBOT.courses.Recommendations = {
    evaluate,
    answer(text) {
      const query = searchText(text).replace(/٫/g, '.');
      const requirement = intents.requirements.test(query);
      const detail = requirement || intents.details.test(query) || /^\d{4,8}[?؟]?$/.test(query);
      const comparison = intents.comparison.test(query);
      const required = intents.required.test(query) && (intents.missing.test(query) || intents.recommendation.test(query));
      const elective = intents.elective.test(query);
      const scenario = query.match(intents.scenario);
      const load = /(?:^|[^\d.])(\d{1,3}(?:\.\d+)?)\s*(?:נקודות זכות|נז|نقاط دراسية|ساعات? معتمدة|ساعة معتمدة|credits?)/i.exec(query);
      const wantsWorkload = intents.workload.test(query);
      if (!detail && !comparison && !required && !scenario && !wantsWorkload && !intents.recommendation.test(query)) return null;

      const { profile, academics, rows, year } = currentRows();
      if (!profile?.department || !Number.isInteger(profile.semester)) return localReply('scope');
      if (!rows.length) return localReply('noCatalog');
      if (comparison) {
        const compared = findMany(rows, query);
        if (compared.length < 2) return localReply('askComparison');
        const progress = academics.progress;
        const planned = new Set(Object.keys(SWBOT.cache.get().scheduleCourses || {}));
        const recommendations = compared.flatMap(({ course }) => evaluate(rows, { progress, planned, target: course.code }));
        return localReply('comparison', { params: { year }, intent: 'comparison', recommendations });
      }
      const outcome = scenario && findMention(rows, query.slice(scenario.index + scenario[0].length));
      if (scenario && !outcome) return localReply('askCourse');

      const target = detail ? findMention(rows, query) : null;
      if (detail && !target) return localReply('askCourse');

      const semesterMention = query.match(/(?:סמסטר|الفصل (?:الدراسي )?|semester|term)\s*(\d{1,2})(?!\d)/i);
      const semester = semesterMention ? Number(semesterMention[1]) : profile.semester + (intents.next.test(query) ? 1 : 0);
      const program = SWBOT.api.academicPrograms?.().find((item) => item.department === profile.department && item.academicYear === year);
      const study = SWBOT.user.Auth.studyOptions(profile.department);
      if (!detail && (!study.semesters.includes(semester) || (program?.semesters && semester > program.semesters))) {
        return localReply('askSemester');
      }

      const credits = load ? Number(load[1]) : academics.preferences.credits;
      if ((wantsWorkload && credits === null) || (credits !== null && (credits <= 0 || credits > 60))) {
        return localReply('askCredits');
      }
      const state = SWBOT.cache.get();
      const schedule = Object.entries(state.scheduleCourses);
      const progress = { ...academics.progress };
      if (outcome) progress[outcome.course.code] = intents.failed.test(scenario[0]) ? 'failed' : 'passed';
      const interest = query.match(/(?:מתעניינ\S* ב|מעניין אותי |مهتم(?:ة)? ب|interested in )([^؟?.,!]+)[؟?.,!]?$/i);
      const recommendations = evaluate(rows, {
        semester,
        required,
        elective,
        progress,
        planned: new Set(schedule.map(([code]) => code)),
        scheduledCredits: schedule.map(([code, { curriculumScope }]) => SWBOT.api.curriculum(
          code, curriculumScope?.department ?? profile.department, curriculumScope?.academicYear ?? year,
        )?.credits),
        gradeOnly: new Set(Object.keys(state.gradeCourses)),
        interest: (interest ? interest[1] : searchText(academics.preferences.interest)).trim(),
        credits,
        target: target?.course.code,
      });
      if (!recommendations.length) return localReply(credits === null ? 'noMatches' : 'noWithinWorkload');
      return localReply(detail ? 'course' : required ? 'requiredPlan' : 'plan', {
        params: { year, semester },
        intent: detail ? (requirement ? 'prerequisites' : 'overview') : 'recommendations',
        recommendations,
        recommendationNotes: [
          ...(outcome ? [{ key: 'recommend.scenario' }] : []),
          ...(credits !== null && !detail ? [{ key: 'recommend.workload', params: { credits } }] : []),
        ],
      });
    },
    contextCodes(text, reply) {
      if (reply?.recommendations?.length) return reply.recommendations.slice(0, 6).map(({ code }) => code);
      const { rows } = currentRows();
      const query = searchText(text);
      const hits = findMany(rows, query);
      if (hits.length) return hits.map(({ course }) => course.code);
      const hit = findMention(rows, query);
      return hit ? [hit.course.code] : [];
    },
  };
})();
