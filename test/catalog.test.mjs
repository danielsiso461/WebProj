import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCurriculum, updateCatalog } from '../scripts/fetch-academic-courses.mjs';
const heading =
    '<tr><th>מספר הקורס</th><th>שם הקורס</th><th>הרצאה</th><th>נקודות זכות</th><th>קדם</th></tr>';
const section = (title, rows, type = '') =>
    `<a class="accordion-title">${title}</a>${type && `<strong>${type}</strong>`}<table>${heading}${rows}</table>`;
const row = (code, name, hours, credits, requirements = '') =>
    `<tr><td>${code}</td><td>${name}</td><td>${hours}</td><td>${credits}</td><td>${requirements}</td></tr>`;
const program = {
    department: 'softwareEngineering',
    academicYear: '2026-2027',
    semesters: 2,
    sourceUrl: 'https://w3.braude.ac.il/shnaton-26-27/bsc/software/',
    retrievedAt: '2026-12-01',
};

test('the importer validates all expected semester tables and retains missing and complex fields as unknown', () => {
    const first = section('סמסטר 1', row('12345', 'מבחן', '2', '3'), 'חובה');
    const second = section('סמסטר 2*', row('12346', 'מבחן ב', '–', '–', '12345 או פטור'));
    const elective = section('אשכול בחירה', row('12347', 'מבחן ג', '3', '2.5'));
    const candidates = parseCurriculum(first + second + elective, program);
    assert.equal(candidates.get('12345').semester, 1);
    assert.equal(candidates.get('12345').elective, false);
    assert.equal(candidates.get('12346').lecture, 0);
    assert.equal(candidates.get('12346').credits, null);
    assert.equal(candidates.get('12346').prerequisites, null);
    assert.equal(candidates.get('12346').requirementsText, '12345 או פטור');
    assert.equal(candidates.get('12347').semester, null);
    assert.equal(candidates.get('12347').elective, true);
    assert.throws(() => parseCurriculum(first, program), /semester tables/);
});

test('catalog replacement keeps other programs and refuses truncated or regressed data', () => {
    const oldScope = {
        ...program,
        name: 'מבחן',
        semester: 1,
        elective: false,
        credits: 3,
        lecture: 2,
        tutorial: null,
        lab: null,
        prerequisites: [],
        corequisites: [],
        requirementsText: 'אין',
    };
    const otherScope = { ...oldScope, department: 'informationSystems', credits: 4 };
    const catalog = [
        { code: '12345', name: 'מבחן', lecturers: [], curricula: [oldScope, otherScope] },
    ];
    assert.throws(() => updateCatalog(catalog, program, new Map()), /missing/);
    assert.throws(
        () => updateCatalog(catalog, program, new Map([['12345', { ...oldScope, credits: null }]])),
        /lost credits/,
    );
    const revised = updateCatalog(
        catalog,
        program,
        new Map([
            [
                '12345',
                { ...oldScope, credits: 5, elective: null, requirementsText: '12346 או פטור' },
            ],
        ]),
    );
    assert.equal(revised[0].credits, 5);
    assert.equal(revised[0].elective, false);
    assert.equal(revised[0].curricula[0].prerequisites, null);
    assert.equal(revised[0].curricula[1], otherScope);
    assert.equal(catalog[0].curricula[0].credits, 3);
});
import catalog from '../data/catalog.json' with { type: 'json' };
import { getCourses } from '../src/academic.js';
import { recommendationService } from '../src/recommendations.js';
test('React catalog preserves distinct curricula and separates historical observations', () => {
    const courses = (programId) => getCourses({ bundle: { programId }, catalog }, 'en');
    const software = courses('bsc-software');
    const science = courses('bsc3-software');
    assert.deepEqual(
        [software.length, science.length, courses('bsc-software2').length],
        [117, 26, 45],
    );
    assert.equal(
        software.find((c) => c.id === '65001'),
        undefined,
    );
    assert.equal(science.find((c) => c.id === '65001').semester, 1);
    assert.equal(science.find((c) => c.id === '11004').prerequisites, null);
    assert.deepEqual(software.find((c) => c.id === '11004').prerequisites, []);
    assert.ok(software.every((c) => !c.groups?.length));
    const ctx = {
        program: 'bsc-software',
        user: { role: 'Student' },
        data: { catalog },
        profile: { year: 1, semester: 1, entryYear: '2026-2027' },
        study: {},
    };
    const service = recommendationService(ctx);
    const plan = service.answer('recommend courses up to 6 credits');
    assert.ok(plan.recommendations.length);
    assert.ok(plan.recommendations.reduce((s, c) => s + c.credits, 0) <= 6);
    assert.equal(
        service.answer('next semester', [{ role: 'bot', reply: plan }]).conversation.credits,
        6,
    );
});
