import { available } from './academic.js';
export function recommendForQuestion(text, previous, { courses, profile, study }) {
    const query = text.replace(/[٠-٩]/g, (n) => String(n.charCodeAt(0) - 1632));
    const semester = query.match(/(?:semester|סמסטר|الفصل)\s*([1-8])/i);
    const next = /next semester|סמסטר הבא|الفصل القادم/i.test(query);
    const limit = query.match(/(\d{1,2}(?:\.\d+)?)\s*(?:credits?|נ["״']?ז|נקודות|نقاط)/i);
    const current = (profile.year - 1) * 2 + profile.semester;
    const number = next ? current + 1 : Number(semester?.[1] || previous?.term || current);
    const term = { year: Math.ceil(number / 2), semester: ((number - 1) % 2) + 1 };
    const max = Number(limit?.[1] || previous?.limit || profile.limit || 0);
    const eligible = available(courses, term, study);
    const ordered = eligible.sort(
        (a, b) =>
            Number(study.progress?.[b.id] === 'failed') -
            Number(study.progress?.[a.id] === 'failed'),
    );
    let credits = 0;
    const selected = [];
    for (const c of ordered) {
        if (max && (!c.credits || credits + c.credits > max)) continue;
        if (
            c.corequisites?.some(
                (id) => study.progress?.[id] !== 'completed' && !selected.some((x) => x.id === id),
            )
        )
            continue;
        selected.push(c);
        credits += c.credits || 0;
    }
    return { term: number, limit: max, selected };
}
