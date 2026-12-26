import { departments, officialCurriculum } from './academic.js';
function searchText(value) {
    const digitValue = (base) => (digit) => String(digit.charCodeAt(0) - base);
    return String(value ?? '')
        .toLowerCase()
        .normalize('NFKD')
        .replace(/\p{M}/gu, '')
        .replace(/[ـ׳״'"]/g, '')
        .replace(/[أإآٱ]/g, 'ا')
        .replace(/ى/g, 'ي')
        .replace(/[٠-٩]/g, digitValue(0x0660))
        .replace(/[۰-۹]/g, digitValue(0x06f0))
        .replace(/\s+/g, ' ')
        .trim();
}
export function recommendationService(ctx) {
    function courseName(course, lang) {
        return ctx.data.catalog.courseNames[course.code]?.[lang] || course.name;
    }
    const scopedEvidence = new Set(['verified-official', 'cached-official']);
    const officialHosts = new Set(['w3.braude.ac.il', 'info.braude.ac.il', 'braude.ac.il']);

    const intents = {
        requirements:
            /(?:דרישות|תנאי|קורסי) (?:ה)?קדם|(?:ال)?متطلبات (?:ال)?(?:سابقة|مسبقة)|متطلبات (?:المساق|المقرر)|(?:pre|co)requisites?/i,
        details:
            /(?:מידע על|פרטי |ספר\S* לי על|מהו? הקורס|כמה נקודות).*(?:קורס|\d{4,8})|(?:معلومات عن|تفاصيل|حدثني عن|كم ساعة).*(?:مساق|مقرر|\d{4,8})|(?:tell me about|details for|how many credits).*(?:course|\d{4,8})/i,
        comparison:
            /(?:השווה|השווא|הבדל בין)|(?:قارن|مقارن|الفرق بين)|compar(?:e|ison)|difference between/i,
        recommendation:
            /המלצ|להמליץ|[תמ]מלי[צץ]|כדאי|מה (?:לקחת|אפשר ללמוד|אני (?:יכול|יכולה) ללמוד)|קורסים פתוחים|(?:تنصح|انصح|اقترح|اقتراح|توصي|توصية|ترشيح|اوص|ماذا يمكنني (?:اخذ|دراسة))|(?:recommend|suggest|what (?:should|can) i take)/i,
        courses: /קורס(?:ים|י)?|مساق|مقرر|المواد|(?:^|\s)مواد|courses?|modules?/i,
        courseQuestion:
            /(?:אילו|איזה|מה|יש|מחפש|מחפשת|רשימת).{0,24}קורס|(?:اي|ما|شو|اريد|اعطني).{0,26}(?:مساق|مقرر|المواد)|(?:what|which|list|show).{0,18}(?:courses?|modules?)/i,
        semesterQuestion:
            /^(?:ו?מה (?:יש|נלמד|לומדים)|ماذا (?:ندرس|يوجد)|شو في|what(?:s| is| are) (?:available|offered))/i,
        required:
            /(?:קורס(?:י|ים)? (?:ה)?חובה|חובות לתואר)|(?:مساق|مقرر)(?:ات)? (?:ال)?(?:الزامية|اجبارية|الزامي|اجباري)|required courses/i,
        elective: /קורס(?:י)? (?:ה)?בחירה|(?:مساق|مقرر)(?:ات)? (?:ال)?اختياري|elective/i,
        missing: /חסר|נותר|باق|متبقي|تنقص|remaining|missing|left to take/i,
        workload:
            /(?:רוצה|יעד|עד|בערך|מערכת של|מקסימום).*(?:נקודות(?: זכות)?|נז)|(?:اريد|حوالي|حتى|اقصى|يزيد|عبء).*(?:ساعات? معتمدة|ساعة معتمدة|نقاط دراسية)|(?:target|around|about|up to|want|at most).*(?:credits?|credit hours?)/i,
        scenario:
            /(?:אם )?(?:לא עברתי|נכשלתי|עברתי)|(?:اذا )?(?:لم انجح|ما نجحت|رسبت|نجحت|اجتزت)|(?:if i |i )?(?:did(?: not|n't) pass|passed|failed)/i,
        failed: /לא עברתי|נכשלתי|لم انجح|ما نجحت|رسبت|did(?: not|n't) pass|failed/i,
        followUp:
            /^(?:ו?(?:מה עם|מה לגבי|איך לגבי)|ואם|ומה אם|ומה|(?:و)?(?:ماذا عن|ما رايك|بالنسبة|لو)|(?:and|what about|how about|what if)\b)/i,
        courseReference:
            /שלו|שלה|הקורס הזה|هذا المساق|هذا المقرر|متطلباته|\b(?:its|this course|that course)\b/i,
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
    const creditUnit =
        '(?:נקודות(?: זכות)?|נקודת זכות|נז|نقاط دراسية|ساعات معتمدة|ساعة معتمدة|credits?(?: hours?)?)';
    const explicitCredits = new RegExp(
        '(?:^|[^\\d.])(-?\\d+(?:\\.\\d+)?)\\s*' + creditUnit + '(?=$|[^\\p{L}])',
        'iu',
    );

    function normalized(value) {
        return searchText(value)
            .replace(/\p{Cf}/gu, '')
            .replace(/٫/g, '.')
            .replace(/[־‑–—]/g, ' ');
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
        const all = new Set();
        const requested = new Set();
        for (const match of query.matchAll(semesterTerm)) {
            const after = query
                .slice(match.index + match[0].length)
                .replace(/^[\s:()]+/, '')
                .replace(/^(?:(?:الدراسي|מספר|رقم|number)\s+)+/i, '');
            const before = query.slice(0, match.index).trim();
            const previousWord = before.match(/[\p{L}\d]+$/u)?.[0] || '';
            const preceding = semesterValue(previousWord);
            const value =
                semesterValue(after.match(/^-?[\p{L}\d]+/u)?.[0] || '') ??
                (/\p{L}/u.test(previousWord) ? preceding : undefined);
            if (value === undefined) continue;
            all.add(value);
            if (/(?:^|\s)(?:ל|for)$/i.test(before) || match[0].startsWith('لل'))
                requested.add(value);
        }
        const terms = requested.size ? requested : all;
        // Multiple incompatible terms need an explicit choice.
        return terms.size > 1 ? NaN : terms.values().next().value;
    }

    function isSemester(value) {
        return (
            value === 'next' ||
            value === 'current' ||
            (Number.isInteger(value) && value >= 1 && value <= 12)
        );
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
        if (Array.isArray(input.courseCodes))
            contract.courseCodes = [...new Set(input.courseCodes.filter(validCode))].slice(0, 6);
        if (scenarioResults.has(input.scenario?.result)) {
            contract.scenario = { result: input.scenario.result };
            if (validCode(input.scenario.courseCode))
                contract.scenario.courseCode = input.scenario.courseCode;
        }
        if (awaitingNames.has(input.awaiting)) contract.awaiting = input.awaiting;
        return contract;
    }

    function conversationContext(history, { topicStart = 0 } = {}) {
        const context = {};
        if (!Array.isArray(history)) return context;
        for (let i = history.length - 1; i >= Math.max(0, topicStart); i--) {
            const message = history[i];
            if (message?.role !== 'bot' || message.pending) continue;
            const fields = semanticFields(message.reply?.conversation);
            if (!fields.intent) continue;
            if (!context.intent) Object.assign(context, fields);
            context.semester ??= fields.semester;
            context.credits ??= fields.credits;
            if (context.semester !== undefined && context.credits !== undefined) break;
        }
        return semanticFields(context);
    }

    function sourceUrl(value) {
        try {
            const url = new URL(value);
            if (
                url.protocol === 'https:' &&
                officialHosts.has(url.hostname) &&
                !url.username &&
                !url.password &&
                !url.port
            ) {
                return url.href;
            }
        } catch {
            /* Ignore malformed source URLs. */
        }
        return null;
    }

    function scopedRecords(courses, department, requestedYear) {
        const rows = courses.flatMap((course) =>
            (course.curricula || [])
                .filter(
                    (record) =>
                        officialCurriculum(record) &&
                        record.department === department &&
                        scopedEvidence.has(record.verificationStatus) &&
                        sourceUrl(record.sourceUrl),
                )
                .map((record) => ({ course, record })),
        );
        const year =
            requestedYear ||
            rows
                .map(({ record }) => record.academicYear)
                .filter(Boolean)
                .sort()
                .at(-1);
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
        const short = rows.filter(({ course }) =>
            ['he', 'ar', 'en'].some((lang) => {
                const beginning = normalized(courseName(course, lang))
                    .split(/\s+/)
                    .slice(0, 2)
                    .join(' ');
                return beginning.includes(' ') && beginning.length >= 7 && text.includes(beginning);
            }),
        );
        return short.length === 1 ? short[0] : null;
    }

    function findMany(rows, text) {
        const codes = new Set(text.match(/\b\d{4,8}\b/g));
        return rows
            .filter(({ course }) => codes.has(course.code) || hasCourseName(course, text))
            .slice(0, 6);
    }

    function matchesInterest(course, record, interest) {
        if (!interest) return false;
        const candidates = [interest];
        if (/בינה מלאכותית|الذكاء الاصطناعي|artificial intelligence/.test(interest)) {
            candidates.push('בינה מלאכותית', 'الذكاء الاصطناعي', 'artificial intelligence');
        }
        const description = normalized(record.description ?? course.description);
        return candidates.some(
            (candidate) =>
                hasCourseName(course, candidate) ||
                description.includes(candidate) ||
                ['he', 'ar', 'en'].some((lang) =>
                    normalized(courseName(course, lang)).includes(candidate),
                ),
        );
    }

    function requirements(codes) {
        return Array.isArray(codes) && codes.every((code) => /^\d{4,8}$/.test(String(code)))
            ? codes.map(String)
            : null;
    }

    function checks(record, progress, planned, hasStudentProgress) {
        const prerequisites = requirements(record.prerequisites);
        const corequisites = requirements(record.corequisites);
        const needsEvidence = [
            ...(prerequisites || []),
            ...(corequisites || []).filter((code) => !planned.has(code)),
        ];
        const unmet = needsEvidence.filter(
            (code) =>
                progress[code] === 'failed' || (hasStudentProgress && progress[code] === undefined),
        );
        const incomplete =
            prerequisites === null ||
            corequisites === null ||
            needsEvidence.some(
                (code) =>
                    progress[code] === 'completed' ||
                    (!hasStudentProgress && progress[code] === undefined),
            );
        return {
            prerequisites,
            corequisites,
            unmet: [...new Set(unmet)],
            eligibility: unmet.length
                ? 'blocked'
                : !hasStudentProgress || incomplete
                  ? 'unknown'
                  : 'eligible',
        };
    }

    function evaluate(
        rows,
        {
            progress = {},
            planned = new Set(),
            gradeOnly = new Set(),
            semester,
            required = false,
            elective = false,
            includeEarlier = false,
            includeUndated = false,
            hasStudentProgress = true,
            interest = '',
            credits = null,
            scheduledCredits,
            target,
        },
    ) {
        const results = [];
        for (const { course, record } of rows) {
            const { code } = course;
            const status = progress[code];
            const failed = status === 'failed';
            const inSemester =
                record.semester === semester ||
                (includeEarlier &&
                    required &&
                    Number.isInteger(record.semester) &&
                    record.semester < semester) ||
                (includeUndated && elective && record.semester === null);
            if (target && target !== code) continue;
            if (
                !target &&
                (!inSemester ||
                    status === 'passed' ||
                    status === 'completed' ||
                    (!required && planned.has(code)) ||
                    (required && record.elective !== false) ||
                    (elective && record.elective !== true))
            )
                continue;

            const relevant = matchesInterest(course, record, interest);
            results.push({
                code,
                department: record.department,
                academicYear: record.academicYear,
                credits:
                    Number.isFinite(record.credits) && record.credits >= 0 ? record.credits : null,
                semester: record.semester ?? null,
                elective: typeof record.elective === 'boolean' ? record.elective : null,
                sourceUrl: sourceUrl(record.sourceUrl),
                verificationStatus: record.verificationStatus,
                originalRequirements:
                    typeof record.requirementsText === 'string' && record.requirementsText.trim()
                        ? record.requirementsText.trim()
                        : null,
                ...checks(record, progress, planned, hasStudentProgress),
                availability: 'unverified',
                reason: target
                    ? 'course'
                    : failed
                      ? 'failed'
                      : relevant
                        ? 'interest'
                        : record.elective === false
                          ? hasStudentProgress
                              ? 'required'
                              : 'requiredCatalog'
                          : 'semester',
                planned: planned.has(code),
                gradeOnly: gradeOnly.has(code) && !planned.has(code) && !status,
            });
        }

        const eligibilityRank = { eligible: 0, unknown: 1, blocked: 2 };
        const reasonRank = { failed: 0, interest: 1, required: 2, semester: 3, course: 0 };
        results.sort(
            (a, b) =>
                eligibilityRank[a.eligibility] - eligibilityRank[b.eligibility] ||
                reasonRank[a.reason] - reasonRank[b.reason] ||
                a.code.localeCompare(b.code, 'en'),
        );
        if (credits === null || target) return results.slice(0, 6);

        const plannedCredits =
            scheduledCredits ??
            [...planned].map(
                (code) => rows.find(({ course }) => course.code === code)?.record.credits,
            );
        if (plannedCredits.some((value) => !Number.isFinite(value) || value < 0)) return [];
        let remaining = credits - plannedCredits.reduce((sum, value) => sum + value, 0);
        const fitted = [];
        for (const result of results) {
            if (result.credits === null || result.credits > remaining || result.planned) continue;
            fitted.push(result);
            remaining -= result.credits;
            if (fitted.length === 6) break;
        }
        return fitted;
    }

    function localReply(key, extra = {}) {
        return {
            key: 'recommend.' + key,
            mode: 'local',
            topic: 'course-recommendations',
            ...extra,
        };
    }

    function currentRows() {
        const { program, profile, study, data, user } = ctx;
        const student = user.role === 'Student';
        const department = departments[program];
        const progress = Object.fromEntries(
            Object.entries(study.progress || {})
                .filter(([, s]) => s === 'failed' || s === 'completed')
                .map(([id, s]) => [id, s === 'completed' ? 'passed' : s]),
        );
        const academics = {
            progress,
            preferences: {
                credits: profile.limit ? Number(profile.limit) : null,
                interest: profile.preferences || '',
            },
        };
        const defaultSemester =
            profile.year && profile.semester
                ? (profile.year - 1) * 2 + profile.semester
                : undefined;
        return {
            student,
            admin: !student,
            department,
            defaultSemester,
            academics,
            ...scopedRecords(data.catalog.CATALOG, department, profile.entryYear),
        };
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
        const continuation =
            intents.followUp.test(query) || /^(?:ו(?:אילו|איזה|רק)|و(?:اي|ما)|only\b)/i.test(query);
        const bare = statement.replace(
            /^(?:ו?מה (?:עם|לגבי)|ואם|و?ماذا عن|what about|how about|and)\s+/i,
            '',
        );
        const bounded =
            /^(?:(?:עד|בערך|حوالي|حتى|up to|at most|about|around)\s+)?(-?\d+(?:\.\d+)?)$/.exec(
                bare,
            );
        const rawCredits = explicitCredits.exec(query);
        const workload =
            intents.workload.test(query) ||
            Boolean(
                rawCredits &&
                (new RegExp('^-?\\d+(?:\\.\\d+)?\\s*' + creditUnit + '$', 'iu').test(statement) ||
                    continuation),
            );
        const waitingCredits = context.awaiting === 'credits' && Boolean(bounded);
        const creditFollowUp =
            waitingCredits ||
            (context.intent === 'recommendations' &&
                (workload || (continuation && /^(?:עד|حتى|up to|at most)\s+/i.test(bare))));
        const shortSemester =
            !creditFollowUp &&
            (context.awaiting === 'semester' ||
                context.intent === 'recommendations' ||
                continuation)
                ? semesterValue(bare)
                : undefined;
        const namedSemester = semesterIn(query);
        const semester = namedSemester ?? shortSemester;
        const shortTermFollowUp =
            context.semester !== undefined &&
            namedSemester !== undefined &&
            statement.split(/\s+/).length <= 3;

        const requirement = intents.requirements.test(query);
        const comparison = intents.comparison.test(query);
        const scenario = intents.scenario.exec(query);
        const planFollowUp = continuation && context.intent === 'recommendations';
        const required =
            (intents.required.test(query) &&
                (intents.missing.test(query) ||
                    intents.courseQuestion.test(query) ||
                    intents.recommendation.test(query))) ||
            (planFollowUp && /חובה|الزامي|اجباري|required|compulsory/i.test(query));
        const elective =
            intents.elective.test(query) || (planFollowUp && /בחירה|اختياري|elective/i.test(query));
        const courseSignals = courseMentions(rows, query);
        // The FAQ explains course types. The comparison engine needs individual courses.
        if (
            comparison &&
            semester === undefined &&
            courseSignals.length < 2 &&
            /חובה|الزامي|اجباري|required|compulsory/i.test(query) &&
            /בחירה|اختياري|elective/i.test(query)
        )
            return null;
        const wantsPlan =
            workload ||
            Boolean(scenario) ||
            required ||
            intents.recommendation.test(query) ||
            (semester !== undefined &&
                (intents.courses.test(query) ||
                    intents.semesterQuestion.test(query) ||
                    continuation ||
                    /^-?\d+$/.test(bare) ||
                    semesterValue(bare) !== undefined ||
                    shortTermFollowUp)) ||
            intents.courseQuestion.test(query) ||
            (planFollowUp && (creditFollowUp || elective || semester !== undefined));
        const detail =
            intents.details.test(query) ||
            (validCode(statement) && !context.awaiting) ||
            (courseSignals.length > 0 &&
                (continuation || context.awaiting === 'course') &&
                !context.scenario);
        const pendingAnswer =
            Boolean(context.awaiting) &&
            !requirement &&
            !comparison &&
            (creditFollowUp ||
                shortSemester !== undefined ||
                semester !== undefined ||
                ((context.awaiting === 'course' || context.awaiting === 'comparison') &&
                    courseSignals.length));
        const sameTopic =
            continuation ||
            pendingAnswer ||
            creditFollowUp ||
            shortTermFollowUp ||
            (shortSemester !== undefined && context.intent === 'recommendations') ||
            (!courseSignals.length &&
                (requirement || detail) &&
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
        if (intent === 'recommendations') {
            request.semester = semester ?? context.semester;
            request.referenceSemester = continuation ? context.semester : undefined;
            request.credits = context.credits;
            request.missingRequirements = required && intents.missing.test(query);
        } else if (semester !== undefined) {
            request.semester = semester;
        }
        if (rawCredits && (workload || creditFollowUp)) request.credits = Number(rawCredits[1]);
        else if (bounded && creditFollowUp) request.credits = Number(bounded[1]);
        else if (workload) request.creditsMissing = true;
        if (required || elective) request.courseType = required ? 'required' : 'elective';

        if (comparison || intent === 'comparison') {
            request.courseCodes = [
                ...new Set([...(pendingAnswer ? context.courseCodes || [] : []), ...courseSignals]),
            ];
        } else if (intent === 'prerequisites' || intent === 'overview') {
            request.courseCodes = courseSignals.length ? courseSignals : previous.courseCodes;
        } else if (semester !== undefined || workload || scenario) {
            // Displayed courses from a previous term aren't the scope of a new recommendation.
            delete request.courseCodes;
        }

        if (scenario && intent === 'recommendations') {
            const afterOutcome = query
                .slice(scenario.index + scenario[0].length)
                .split(/[,،;؛؟?]/, 1)[0];
            const course = findMention(rows, afterOutcome);
            request.scenario = {
                result: intents.failed.test(scenario[0]) ? 'failed' : 'passed',
                courseCode: course?.course.code,
            };
        } else if (
            pendingAnswer &&
            context.scenario &&
            context.awaiting === 'course' &&
            courseSignals.length === 1
        ) {
            request.scenario = { ...context.scenario, courseCode: courseSignals[0] };
        }
        const interest = query.match(
            /(?:מתעניינ\S* ב|מעניין אותי |مهتم(?:ة)? ب|interested in )([^؟?.,!]+)[؟?.,!]?$/i,
        );
        request.interest = interest?.[1]?.trim();
        return request;
    }

    function resolveRequest(
        request,
        { student, admin, department, defaultSemester, academics, rows, year },
    ) {
        const base = semanticFields(request);
        const reply = (key, extra = {}, awaiting) =>
            localReply(key, {
                conversation: { ...base, ...(awaiting ? { awaiting } : {}) },
                ...extra,
            });
        if (!department) return admin ? reply('askDepartment') : reply('scope');
        if (!rows.length) return reply('noCatalog');
        const requested = new Set(request.courseCodes || []);
        const knownCodes = [...requested].filter((code) =>
            rows.some(({ course }) => course.code === code),
        );
        const referenceSemester = request.referenceSemester ?? defaultSemester;
        const semester =
            request.semester === 'next'
                ? referenceSemester + 1
                : request.semester === 'current' || request.semester === undefined
                  ? defaultSemester
                  : request.semester;
        const key = Math.ceil(semester / 2) + '-' + (((semester - 1) % 2) + 1);
        const schedule = student ? (ctx.study.plans?.[key] || []).map((g) => [g.courseId, g]) : [];
        const planned = new Set(schedule.map(([code]) => code));
        const progress = { ...academics.progress };

        if (request.intent === 'comparison') {
            if (knownCodes.length < 2) return reply('askComparison', {}, 'comparison');
            const recommendations = knownCodes.slice(0, 6).flatMap((code) =>
                evaluate(rows, {
                    progress,
                    planned,
                    hasStudentProgress: student,
                    target: code,
                }),
            );
            base.courseCodes = recommendations.map(({ code }) => code);
            return reply('comparison', { params: { year }, intent: 'comparison', recommendations });
        }

        const detail = request.intent === 'prerequisites' || request.intent === 'overview';
        if (detail && knownCodes.length !== 1) return reply('askCourse', {}, 'course');
        if (!detail && request.scenario) {
            const { result, courseCode } = request.scenario;
            if (!rows.some(({ course }) => course.code === courseCode)) {
                return reply(
                    result === 'failed' ? 'askFailedCourse' : 'askPassedCourse',
                    {},
                    'course',
                );
            }
            progress[courseCode] = result;
        }

        const program = ctx.data.catalog.ACADEMIC_PROGRAMS.find(
            (p) => p.department === department && p.academicYear === year,
        );
        if (
            !detail &&
            (!Number.isInteger(semester) || semester < 1 || semester > program?.semesters)
        ) {
            delete base.semester;
            return reply('askSemester', {}, 'semester');
        }
        if (!detail) base.semester = semester;

        const credits = detail ? null : (request.credits ?? academics.preferences.credits);
        if (!detail && (request.creditsMissing || (credits !== null && !isCredits(credits)))) {
            return reply('askCredits', {}, 'credits');
        }
        if (credits !== null) base.credits = credits;

        const required = request.courseType === 'required';
        const includeEarlier =
            student && required && request.missingRequirements && request.semester === undefined;
        const scheduledCredits =
            credits === null
                ? undefined
                : schedule.map(
                      ([code]) => rows.find((r) => r.course.code === code)?.record.credits,
                  );
        if (scheduledCredits?.some((value) => !Number.isFinite(value) || value < 0))
            return reply('unknownScheduledCredits');
        const recommendations = evaluate(rows, {
            semester,
            required,
            elective: request.courseType === 'elective',
            includeEarlier,
            includeUndated: student && request.semester === undefined,
            hasStudentProgress: student,
            progress,
            planned,
            scheduledCredits,
            gradeOnly: new Set(student ? Object.keys(ctx.study.grades || {}) : []),
            interest: request.interest || normalized(academics.preferences.interest),
            credits,
            target: detail ? knownCodes[0] : null,
        });
        if (!recommendations.length)
            return reply(credits === null ? 'noMatches' : 'noWithinWorkload');
        base.courseCodes = recommendations.map(({ code }) => code);
        const planKey = required
            ? includeEarlier
                ? 'requiredPlan'
                : 'requiredForSemester'
            : 'plan';
        return reply(detail ? 'course' : planKey, {
            params: { year, semester },
            intent: request.intent,
            recommendations,
            recommendationNotes: [
                ...(!detail && request.scenario ? [{ key: 'recommend.scenario' }] : []),
                ...(credits !== null && !detail
                    ? [{ key: 'recommend.workload', params: { credits } }]
                    : []),
            ],
        });
    }

    return {
        evaluate,
        conversationContext,
        answer(text, history = [], options = {}) {
            const catalog = currentRows(options.scope);
            const request = localRequest(text, conversationContext(history, options), catalog.rows);
            return request ? resolveRequest(request, catalog) : null;
        },
        answerInterpreted(interpretation, history = [], options = {}) {
            const fields = semanticFields(interpretation);
            if (!fields.intent) return null;
            const context = conversationContext(history, options);
            const catalog = currentRows(options.scope);
            const local = options.text ? localRequest(options.text, context, catalog.rows) : null;
            const intent = local?.intent ?? fields.intent;
            const previous = context.intent === intent ? context : {};
            const request = {
                ...previous,
                ...local,
                intent,
                semester: local?.semester ?? context.semester ?? fields.semester,
                credits: local?.credits ?? context.credits ?? fields.credits,
                courseType: local?.courseType ?? fields.courseType ?? previous.courseType,
                courseCodes: local?.courseCodes?.length
                    ? local.courseCodes
                    : (fields.courseCodes ?? previous.courseCodes),
            };
            if (local?.scenario || fields.scenario)
                request.scenario = {
                    result: local?.scenario?.result ?? fields.scenario?.result,
                    courseCode: local?.scenario?.courseCode ?? fields.scenario?.courseCode,
                };
            if (isCredits(request.credits)) request.creditsMissing = false;
            delete request.awaiting;
            return resolveRequest(request, catalog);
        },
        contextCodes(text, reply, { scope } = {}) {
            if (reply?.recommendations?.length)
                return reply.recommendations.slice(0, 6).map(({ code }) => code);
            const { rows } = currentRows(scope);
            return courseMentions(rows, normalized(text));
        },
    };
}
