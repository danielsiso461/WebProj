import { scheduleCommand } from './selection.js';
import { recommendationService } from './recommendations.js';
import { translateReply } from './Localization/recommendations.js';
import { answerKnowledge, normalize } from '../public/knowledge.js';
import { combineKnowledge } from '../public/programs.js';
import { departments } from './academic.js';
import { api } from './DataAccess/APIClient.js';

export async function answer(question, messages, ctx, gemini, live) {
    const { program, data, lang, t, user, courses, profile } = ctx;
    const department = departments[program];
    const entryYear = profile.entryYear;
    const base = {
        question,
        id: crypto.randomUUID(),
        topic: 'faq',
        mode: 'local answer',
        date: new Date().toISOString(),
        program,
        sources: [],
        codes: [],
    };
    const query = normalize(question);
    const pick = scheduleCommand(question, courses);
    if (pick && user.role === 'Student') {
        const c = courses.find((c) => c.id === pick.courseId);
        if (!c) return { ...base, text: t('empty') };
        return {
            ...base,
            topic: 'courses',
            pick,
            text: t(pick.remove ? 'removed from shortlist' : 'added to shortlist') + ' · ' + c.name,
            sources: [{ title: c.id, url: c.sourceUrl }],
        };
    }
    if (live) {
        try {
            const result = await api('search', { question, programId: program, entryYear });
            const sources = result.results.filter((s) => s.status === 'accessed');
            if (sources.length)
                return {
                    ...base,
                    mode: 'official search',
                    text: sources.map((s) => s.passages?.join('\n')).join('\n') || t('source'),
                    sources,
                };
        } catch {
            base.fallback = true;
        }
    }
    if (/ממוצע|average|معدل/.test(query))
        return { ...base, text: t('weighted average') + ' · ' + (user.summary?.average ?? '—') };
    const faq = user.records.find(
        (r) =>
            r.kind === 'faq' &&
            (!r.program || r.program === program) &&
            normalize(r.title) === query,
    );
    if (faq)
        return {
            ...base,
            text: faq.text,
            sources: faq.url ? [{ title: faq.title, url: faq.url }] : [],
        };
    const engine = recommendationService(ctx);
    const history = messages.map((m) => ({ role: 'bot', reply: { conversation: m.conversation } }));
    let reply = engine.answer(question, history);
    if (gemini && department) {
        const context = engine.conversationContext(history);
        try {
            const { interpretation } = await api('ai/intent', {
                question,
                department,
                language: lang,
                consent: true,
                ...(context.intent ? { context } : {}),
            });
            // Only an explicit user budget can change the workload.
            const { credits, ...parsed } = interpretation;
            const grounded = engine.answerInterpreted(parsed, history, { text: question });
            if (grounded) {
                reply = grounded;
                base.mode = 'Gemini';
            }
        } catch {
            base.fallback = true;
        }
    }
    if (!reply) {
        const matches = courses.filter((c) =>
            [c.id, c.name, c.original].some((v) => v && query.includes(normalize(v))),
        );
        if (matches.length)
            reply = engine.answerInterpreted(
                {
                    intent: matches.length > 1 ? 'comparison' : 'overview',
                    courseCodes: matches.slice(0, 6).map((c) => c.id),
                },
                history,
            );
    }
    if (reply) {
        const { key, params, conversation, recommendationNotes = [] } = reply;
        const items = reply.recommendations || [];
        const programInfo = data.catalog.ACADEMIC_PROGRAMS.find(
            (p) => p.department === department && p.academicYear === entryYear,
        );
        return {
            ...base,
            topic: reply.intent === 'recommendations' ? 'recommendations' : 'courses',
            key,
            params,
            conversation,
            notes: recommendationNotes,
            text: translateReply(lang, key, params),
            codes: items.map((i) => i.code),
            cards: items.map(
                ({ code, reason, eligibility, unmet, planned, gradeOnly, workloadUnknown }) => ({
                    code,
                    reason,
                    eligibility,
                    unmet,
                    planned,
                    gradeOnly,
                    workloadUnknown,
                }),
            ),
            sources: programInfo ? [{ title: entryYear, url: programInfo.sourceUrl }] : [],
        };
    }
    const kb = combineKnowledge(data.knowledge, data.bundle.knowledge, program, entryYear);
    const local = answerKnowledge(question, kb, data.sources);
    return {
        ...base,
        text: local.entries.length ? local.text : t('empty'),
        sources: local.sources,
    };
}
