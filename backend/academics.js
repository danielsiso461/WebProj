import { readFileSync } from 'node:fs';
import { getCourses, departments, average } from '../src/academic.js';
export function catalog() {
    return JSON.parse(readFileSync(new URL('../data/catalog.json', import.meta.url), 'utf8'));
}
export function academicProfile(input, source) {
    const {
        program,
        year = 0,
        semester = 0,
        entryYear = '2026-2027',
        preferences = '',
        limit = '',
    } = input;
    const info = source.ACADEMIC_PROGRAMS.find(
        (p) => p.department === departments[program] && p.academicYear === entryYear,
    );
    if (
        !info ||
        !Number.isInteger(year) ||
        year < 0 ||
        year > Math.ceil(info.semesters / 2) ||
        ![0, 1, 2].includes(semester) ||
        typeof preferences !== 'string' ||
        preferences.length > 500 ||
        (limit !== '' &&
            (!Number.isFinite(Number(limit)) || Number(limit) <= 0 || Number(limit) > 60))
    )
        throw Error('invalid');
    return { program, entryYear, year, semester, preferences, limit: String(limit) };
}
export function scopedCourses(source, profile) {
    return getCourses(
        { catalog: source, bundle: { programId: profile.program, entryYear: profile.entryYear } },
        'he',
    );
}
export function summarize(state, source) {
    const courses = scopedCourses(source, state.profile);
    const grades = state.studies[state.profile.program]?.grades || {};
    const counted = {};
    let total = 0;
    for (const c of courses) {
        const g = grades[c.id];
        if (g && Number.isFinite(g.score) && c.credits > 0) {
            counted[c.id] = { score: g.score, credits: c.credits };
            total += c.credits;
        }
    }
    return { average: average(counted), total };
}
// Read old accounts without returning identifiers or trusting old client weights.
export function publicState(state, source) {
    const { program, year, semester, preferences, entryYear, limit } = state.profile;
    const supported = Object.hasOwn(departments, program);
    const profile = supported
        ? {
              program,
              year,
              semester,
              preferences,
              entryYear: entryYear || '2026-2027',
              limit: limit || '',
          }
        : { program: '', year: 0, semester: 0, entryYear: '2026-2027', preferences: '', limit: '' };
    const studies = {};
    for (const [key, study] of Object.entries(state.studies)) {
        if (!Object.hasOwn(departments, key)) continue;
        const grades = Object.fromEntries(
            Object.entries(study.grades || {}).map(([id, g]) => [id, { score: g.score }]),
        );
        studies[key] = { ...study, grades };
    }
    return {
        profile,
        studies,
        chats: state.chats.filter((c) => Object.hasOwn(departments, c.program)),
    };
}
