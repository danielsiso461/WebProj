import assert from 'node:assert/strict';
import { test } from 'node:test';
import catalog from '../data/catalog.json' with { type: 'json' };
import { recommendationService } from '../src/recommendations.js';
function runtime() {
    const ctx = {
        program: 'bsc-software',
        user: { role: 'Student' },
        data: { catalog },
        profile: { year: 1, semester: 1, entryYear: '2026-2027' },
        study: {},
    };
    return { service: recommendationService(ctx), ctx };
}
const verifiedSource = 'https://w3.braude.ac.il/shnaton-26-27/bsc/software/';
function row(code, overrides = {}) {
    return {
        course: { code },
        record: {
            semester: 2,
            elective: false,
            credits: 3,
            sourceUrl: verifiedSource,
            prerequisites: [],
            corequisites: [],
            ...overrides,
        },
    };
}

test('eligibility uses passed results and planned corequisites, with explicit unknowns', () => {
    const { service } = runtime();
    const rows = [
        row('10001', { prerequisites: ['54321'], corequisites: ['65432'] }),
        row('10002', { prerequisites: ['76543'] }),
        row('10003', { prerequisites: null }),
        row('10004', { prerequisites: ['65432'] }),
        row('10005', { prerequisites: ['98765'] }),
    ];
    const results = service.evaluate(rows, {
        semester: 2,
        progress: { 54321: 'passed', 76543: 'failed', 98765: 'completed' },
        planned: new Set(['65432', '98765']),
        gradeOnly: new Set(['76543']),
    });
    const result = Object.fromEntries(results.map((entry) => [entry.code, entry]));
    assert.equal(result['10001'].eligibility, 'eligible');
    assert.equal(result['10002'].eligibility, 'blocked');
    assert.equal(result['10002'].unmet.join(','), '76543');
    assert.equal(result['10003'].eligibility, 'unknown');
    assert.equal(result['10004'].eligibility, 'blocked');
    assert.equal(result['10005'].eligibility, 'unknown');
    assert.equal(result['10001'].availability, 'unverified');
    assert.equal(result['10001'].sourceUrl, verifiedSource);
});

test('uses semester, credit budget and explicit progress independently of other selections', () => {
    const { service } = runtime();
    const rows = [
        row('10001', { credits: 5 }),
        row('10002', { credits: 4 }),
        row('10003', { credits: 2 }),
        row('10004', { credits: 3, semester: 3 }),
        row('10005', { credits: 1 }),
        row('10006', { credits: 1 }),
        row('10007', { credits: null }),
    ];
    const results = service.evaluate(rows, {
        semester: 2,
        progress: { 10005: 'passed' },
        planned: new Set(['10001']),
        gradeOnly: new Set(['10006']),
        credits: 8,
    });
    assert.equal(results.map(({ code }) => code).join(','), '10003,10006');
    assert.equal(results[1].gradeOnly, true);
});

test('recognizes the reported Hebrew message and equivalent multilingual semester formulations', () => {
    const { ctx, service } = runtime();

    const messages = [
        ['אשמח להמלצה על קורסים לסמסטר 2', 2],
        ['תמליץ לי על קורסים לסמסטר השני', 2],
        ['איזה קורסים כדאי לי לקחת בסמסטר הבא?', 2],
        ['אילו קורסים יש בסמסטר 3?', 3],
        ['תמליץ לי על קורסים', 1],
        ['מה יש בסמסטר 3?', 3],
        ['קורסים בסמסטר: \u2066٢\u2069', 2],
        ['أرغب في توصية بمساقات للفصل الدراسي الثاني', 2],
        ['اقترح علي مساقات للفصل ٣', 3],
        ['أي المساقات تنصح في الفصل القادم؟', 2],
        ['Show me courses for the second semester.', 2],
    ];
    for (const [question, semester] of messages) {
        const reply = service.answer(question);
        assert.equal(reply?.key, 'recommend.plan', question);
        assert.ok(reply.recommendations.length > 0, question);
        assert.ok(
            reply.recommendations.every(
                (course) =>
                    course.semester === semester &&
                    course.department === 'softwareEngineering' &&
                    course.sourceUrl === verifiedSource,
            ),
            question,
        );
    }
    assert.equal(service.answer('מה ההבדל בין קורס חובה לקורס בחירה?'), null);
    assert.equal(service.answer('ما الفرق بين المساق الإجباري والمساق الاختياري؟'), null);
    assert.equal(
        service.answer('What is the difference between required and elective courses?'),
        null,
    );
});

test('interprets prerequisites, workload and missing required courses in Hebrew and Arabic', () => {
    const { ctx, service } = runtime();

    for (const question of [
        'מה דרישות הקדם של מבני נתונים?',
        'ما المتطلبات السابقة لمساق هياكل البيانات؟',
    ]) {
        const reply = service.answer(question);
        assert.equal(reply.key, 'recommend.course', question);
        assert.equal(reply.intent, 'prerequisites');
        assert.equal(reply.recommendations[0].code, '61739');
    }
    for (const question of ['אני רוצה לקחת עד 20 נקודות זכות', 'أريد أن أسجل حتى ٢٠ ساعة معتمدة']) {
        const reply = service.answer(question);
        assert.equal(reply.key, 'recommend.plan', question);
        assert.equal(reply.conversation.credits, 20);
        assert.ok(
            reply.recommendationNotes.some(
                ({ key, params }) => key === 'recommend.workload' && params.credits === 20,
            ),
        );
    }
    for (const question of ['אילו קורסי חובה חסרים לי?', 'ما المساقات الإلزامية المتبقية؟']) {
        const reply = service.answer(question);
        assert.equal(reply.key, 'recommend.requiredPlan', question);
        assert.ok(
            reply.recommendations.every((course) => course.elective === false),
            question,
        );
    }
});

test('uses a bounded academic context for workload, semester, course and scenario follow-ups', () => {
    const { ctx, service } = runtime();

    const history = [];
    const ask = (text) => {
        const reply = service.answer(text, history);
        history.push({ role: 'user', text }, { role: 'bot', reply });
        return reply;
    };
    assert.equal(ask('אשמח להמלצה על קורסים לסמסטר 2').conversation.semester, 2);
    const budget = ask('ומה עד 20 נקודות זכות?');
    assert.equal(budget.conversation.semester, 2);
    assert.equal(budget.conversation.credits, 20);
    const later = ask('ומה בסמסטר 4?');
    assert.equal(later.conversation.semester, 4);
    assert.equal(later.conversation.credits, 20);
    const required = ask('ואילו מהם חובה?');
    assert.equal(required.conversation.courseType, 'required');
    assert.equal(required.conversation.semester, 4);

    const unresolved = ask('לא עברתי קורס מסוים, מה אני יכולה ללמוד?');
    assert.equal(unresolved.key, 'recommend.askFailedCourse');
    assert.equal(unresolved.conversation.awaiting, 'course');
    const scenario = ask('מבני נתונים');
    assert.equal(scenario.conversation.scenario.result, 'failed');
    assert.equal(scenario.conversation.scenario.courseCode, '61739');
    assert.ok(scenario.recommendationNotes.some(({ key }) => key === 'recommend.scenario'));
    assert.equal((ctx.study.progress || {})['61739'], undefined);
    assert.ok(!JSON.stringify(service.conversationContext(history)).includes('מבני נתונים'));

    const filtered = service.answer('لم أنجح في مساق معين، ما المساقات التي يمكنني دراستها؟');
    assert.equal(filtered.key, 'recommend.askFailedCourse');
    const next = service.answer('هياكل البيانات', [{ role: 'bot', reply: filtered }]);
    assert.equal(next.conversation.scenario.courseCode, '61739');

    const withoutTarget = service.answer('מה דרישות הקדם?');
    assert.equal(withoutTarget.key, 'recommend.askCourse');
    const direct = service.answer('61739', [{ role: 'bot', reply: withoutTarget }]);
    assert.equal(direct.recommendations[0].code, '61739');
    assert.equal(direct.intent, 'prerequisites');
});

test('asks for missing or out-of-range constraints and rechecks interpreted requests against the catalog', () => {
    const { ctx, service } = runtime();

    const semester = service.answer('אילו קורסים יש בסמסטר 30?');
    assert.equal(semester.key, 'recommend.askSemester');
    assert.equal(
        service.answer('השני', [{ role: 'bot', reply: semester }]).conversation.semester,
        2,
    );
    const missing = service.answer('אני רוצה עד כמה נקודות זכות');
    assert.equal(missing.key, 'recommend.askCredits');
    assert.equal(service.answer('٢٢', [{ role: 'bot', reply: missing }]).conversation.credits, 22);
    assert.equal(service.answerInterpreted({ intent: 'unknown', courseCodes: ['61739'] }), null);
    assert.equal(
        service.answerInterpreted({ intent: 'prerequisites', courseCodes: ['999999'] }).key,
        'recommend.askCourse',
    );
    const canonical = service.answerInterpreted({
        intent: 'recommendations',
        semester: 2,
        credits: 20,
    });
    assert.equal(canonical.key, 'recommend.plan');
    assert.ok(canonical.recommendations.every(({ sourceUrl }) => sourceUrl === verifiedSource));
    assert.equal(
        service.answerInterpreted({
            intent: 'overview',
            courseCodes: ['61739'],
            answer: 'Invented',
        }).recommendations[0].code,
        '61739',
    );
});

test('Gemini interpretation cannot replace an explicit or established term and budget', () => {
    const { app, ctx, service } = runtime();

    const prior = service.answer('אשמח להמלצה על קורסים לסמסטר 2');
    const withBudget = service.answer('אני רוצה עד 20 נקודות זכות', [
        { role: 'bot', reply: prior },
    ]);
    const history = [
        { role: 'bot', reply: prior },
        { role: 'bot', reply: withBudget },
    ];
    const mock = { intent: 'recommendations', semester: 1, credits: 60 };
    const explicit = service.answerInterpreted(mock, history, { text: 'ומה לגבי סמסטר 3?' });
    assert.equal(explicit.params.semester, 3);
    assert.equal(explicit.conversation.credits, 20);
    assert.ok(explicit.recommendations.every(({ semester }) => semester === 3));
    const implicit = service.answerInterpreted(mock, history, { text: 'תמליץ לי על קורסים' });
    assert.equal(implicit.params.semester, 2);
    assert.equal(implicit.conversation.credits, 20);
    ctx.study.progress = {};
    for (const course of catalog.CATALOG) {
        if (course.curricula.find((x) => x.department === 'softwareEngineering')?.semester === 2) {
            ctx.study.progress[course.code] = 'completed';
        }
    }
    ctx.study.progress['61741'] = 'failed';
    const noMatch = service.answerInterpreted(mock, history, {
        text: 'אשמח להמלצה על קורסים לסמסטר 2',
    });
    assert.equal(noMatch.key, 'recommend.noWithinWorkload');
    assert.equal(noMatch.conversation.semester, 2);
    assert.equal(noMatch.recommendations, undefined);
    assert.equal(
        service.answerInterpreted(mock, history, { text: 'קורסים לסמסטר 30' }).key,
        'recommend.askSemester',
    );
});

import { answer } from '../src/chat.js';
import { getCourses } from '../src/academic.js';
import { translator } from '../src/Localization/TranslationService.js';
test('admin chat uses explicit program without claiming student eligibility', () => {
    const { ctx, service } = runtime();
    ctx.user.role = 'Admin';
    ctx.program = 'bsc3-software';
    const result = service.answer('show courses for semester 1');
    assert.ok(result.recommendations.length);
    assert.ok(
        result.recommendations.every(
            (c) => c.department === 'computerScience' && c.eligibility === 'unknown',
        ),
    );
    assert.equal(service.answer('show courses for semester 8').key, 'recommend.askSemester');
});
test('chat resolves course commands, uses scoped context and falls back on provider failure', async (t) => {
    const { ctx } = runtime();
    Object.assign(ctx, {
        lang: 'en',
        t: translator('en'),
        courses: getCourses({ catalog, bundle: { programId: ctx.program } }, 'en'),
    });
    ctx.user.records = [];
    const picked = await answer('add course 61741', [], ctx);
    assert.deepEqual(picked.pick, { courseId: '61741', remove: false });
    assert.equal((await answer('הוסף קורס 65001', [], ctx)).pick, undefined);
    const calls = [];
    t.mock.method(globalThis, 'fetch', async (path, opts) => {
        calls.push(JSON.parse(opts.body));
        return Response.json({ error: 'disabled' }, { status: 503 });
    });
    const first = await answer('recommend courses for semester 2', [], ctx, true);
    assert.equal(first.fallback, true);
    assert.equal(first.conversation.semester, 2);
    assert.equal(calls[0].context, undefined);
    const next = await answer('up to 12 credits', [first], ctx, true);
    assert.equal(calls[1].context.semester, 2);
    assert.equal(next.conversation.semester, 2);
    assert.equal(next.conversation.credits, 12);
    assert.ok(
        next.cards.every((card) => ctx.courses.some((c) => c.id === card.code && c.credits > 0)),
    );
});
