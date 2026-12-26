import { recommendForQuestion } from './recommendations';
import { answerKnowledge, normalize } from '../public/knowledge';
import { combineKnowledge } from '../public/programs';
import { departments } from './academic';
import { api } from './DataAccess/APIClient';
export async function answer(question, previous, ctx, gemini, live) {
    const { program, data, lang, t, courses, user } = ctx;
    const department = departments[program];
    const query = normalize(question);
    const entryYear = '2026-2027';
    let matches = courses.filter((c) =>
        [c.id, c.name, c.original].some((x) => x && query.includes(normalize(x))),
    );
    const { selected, term, limit } = recommendForQuestion(question, previous, ctx);
    const recommend =
        /המל|מומל|כדאי|recommend|اقتراح|تنصح|what should|מה ללמוד|ماذا أدرس/.test(query) ||
        (previous?.topic === 'recommendations' &&
            !matches.length &&
            /semester|סמסטר|الفصل|credits|נז|نقاط/.test(query));
    if (recommend) matches = selected;
    if (
        !matches.length &&
        previous &&
        /קדם|אותו|שלו|נקודות|credit|prerequisite|it\b|متطلب/.test(query)
    )
        matches = courses.filter((c) => previous.codes.includes(c.id));
    const codes = matches.slice(0, 6).map((c) => c.id);
    const topic = recommend ? 'recommendations' : matches.length ? 'courses' : 'faq';
    const base = {
        term,
        limit,
        question,
        codes,
        topic,
        id: crypto.randomUUID(),
        mode: 'local answer',
        date: new Date().toISOString(),
        program,
    };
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
        } catch {}
    }
    if (gemini && department && codes.length && !recommend) {
        try {
            const result = await api('ai', {
                language: lang,
                department,
                courseCodes: codes,
                intent:
                    codes.length > 1
                        ? 'comparison'
                        : /קדם|prereq|متطلب/.test(query)
                          ? 'prerequisites'
                          : 'overview',
            });
            return {
                ...base,
                mode: 'Gemini',
                text: result.answer,
                sources: result.sources.map((s) => ({ title: s.code, url: s.sourceUrl })),
            };
        } catch {}
    }
    const faq = user.records.find(
        (r) =>
            r.kind === 'faq' &&
            (query.includes(normalize(r.title)) || normalize(r.title).includes(query)),
    );
    if (faq)
        return {
            ...base,
            text: faq.text,
            sources: faq.url ? [{ title: faq.title, url: faq.url }] : [],
        };
    if (matches.length || recommend)
        return {
            ...base,
            text:
                (recommend
                    ? t('semester') + ' ' + term + ' · ' + t('recommendations') + '\n'
                    : '') +
                (matches
                    .map((c) =>
                        [
                            c.id,
                            c.name,
                            t('credits') + ' ' + (c.credits ?? '—'),
                            t('prerequisites') +
                                ' ' +
                                (c.requirementsText ||
                                    c.prerequisites?.join(', ') ||
                                    (c.prerequisites ? '—' : t('check manually'))),
                        ].join(' · '),
                    )
                    .join('\n') || t('empty')),
            sources: matches.map((c) => ({ title: c.id, url: c.sourceUrl })),
        };
    const kb = combineKnowledge(data.knowledge, data.bundle.knowledge, program, entryYear);
    const local = answerKnowledge(question, kb, data.sources);
    return {
        ...base,
        text: local.entries.length ? local.text : t('empty'),
        sources: local.sources,
    };
}
