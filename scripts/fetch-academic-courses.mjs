import { open, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const catalogPath = fileURLToPath(new URL('../data/catalog.json', import.meta.url));
const officialOrigin = 'https://w3.braude.ac.il';
const agent = 'SWBOTCatalog';
const entities = { amp: '&', quot: '"', apos: "'", nbsp: ' ', lt: '<', gt: '>' };

function text(html) {
    return html
        .replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi, '')
        .replace(/<br\b[^>]*>/gi, ' / ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&#(x[0-9a-f]+|\d+);/gi, (_, value) =>
            String.fromCodePoint(/^x/i.test(value) ? parseInt(value.slice(1), 16) : Number(value)),
        )
        .replace(/&([a-z]+);/gi, (entity, name) => entities[name.toLowerCase()] ?? entity)
        .replace(/\s+/g, ' ')
        .trim();
}

function numeric(value, dashMeansZero = false) {
    if (dashMeansZero && /^[–—-]$/.test(value)) return 0;
    return /^\d+(\.\d+)?$/.test(value) ? Number(value) : null;
}

function tableRows(html) {
    return Array.from(html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi), (row) =>
        Array.from(row[1].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi), (cell) => text(cell[1])),
    );
}

export function parseCurriculum(html, program) {
    const sections = [
        ...html.matchAll(
            /<a\b[^>]*class=["'][^"']*\baccordion-title\b[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi,
        ),
    ];
    const records = new Map();
    const seenSemesters = new Set();
    for (const [index, section] of sections.entries()) {
        const title = text(section[1]);
        const semester = Number(/^סמסטר\s+(\d+)\s*\*?$/.exec(title)?.[1]) || null;
        const electiveSection = title.startsWith('אשכול ') || title.includes('בחירה');
        if (semester && seenSemesters.has(semester)) break;
        if (!semester && !electiveSection) continue;

        const content = html.slice(section.index + section[0].length, sections[index + 1]?.index);
        let foundMainTable = false;
        for (const table of content.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)) {
            const [heading, ...rows] = tableRows(table[1]);
            if (!heading) continue;
            const column = (pattern) => heading.findIndex((cell) => pattern.test(cell));
            const idColumn = column(/מספר.*קורס|סימול|קוד.*קורס/);
            const nameColumn = column(/שם.*קורס/);
            const creditColumn = column(/נקודות זכות|נ[״"']?ז|נק[״"']?ז/);
            if (idColumn < 0 || nameColumn < 0 || creditColumn < 0) continue;
            const lecture = column(/הרצאה/);
            const tutorial = column(/תרגול|תרגיל/);
            const lab = column(/מעבדה/);
            const requirements = column(/קדם/);
            const type = column(/סוג/);
            const previousHeading = [
                ...content.slice(0, table.index).matchAll(/<strong\b[^>]*>([^<]+)<\/strong>/gi),
            ].at(-1);
            const tableType = previousHeading ? text(previousHeading[1]) : '';
            const elective = electiveSection || tableType.includes('בחירה');

            for (const row of rows) {
                const code = row[idColumn];
                if (!/^\d{5,6}$/.test(code)) continue;
                if (row.length !== heading.length || !row[nameColumn])
                    throw new Error(`Incomplete table row for ${code}`);
                const kind = row[type];
                const scope = {
                    department: program.department,
                    academicYear: program.academicYear,
                    name: row[nameColumn],
                    semester,
                    elective:
                        elective || kind === 'בחירה'
                            ? true
                            : kind === 'חובה' || tableType.includes('חובה')
                              ? false
                              : null,
                    credits: numeric(row[creditColumn]),
                    lecture: numeric(row[lecture], true),
                    tutorial: numeric(row[tutorial], true),
                    lab: numeric(row[lab], true),
                    prerequisites: null,
                    corequisites: null,
                    requirementsText: row[requirements] || null,
                    description: null,
                    sourceUrl: program.sourceUrl,
                    retrievedAt: program.retrievedAt,
                    verificationStatus: 'cached-official',
                    availability: 'unverified',
                };
                foundMainTable ||= Boolean(semester);
                if (!records.has(code)) records.set(code, scope);
                else {
                    const existing = records.get(code);
                    for (const field of [
                        'credits',
                        'lecture',
                        'tutorial',
                        'lab',
                        'requirementsText',
                    ]) {
                        if (existing[field] !== scope[field]) existing[field] = null;
                    }
                    if (semester && existing.semester !== semester) existing.semester = null;
                    if (existing.elective !== scope.elective) existing.elective = null;
                }
            }
        }
        if (foundMainTable) seenSemesters.add(semester);
    }
    if (
        seenSemesters.size !== program.semesters ||
        !Array.from({ length: program.semesters }, (_, i) => i + 1).every((value) =>
            seenSemesters.has(value),
        )
    ) {
        throw new Error('The expected semester tables were not all readable');
    }
    return records;
}

// Robots rules scoped to the crawler name or the wildcard group. Longest matching rule wins.
function robotsAllows(robots, uri) {
    const rules = [];
    const path = new URL(uri).pathname;
    let names = [];
    let directivesStarted = false;
    for (const raw of robots.split(/\r?\n/)) {
        const line = raw.split('#', 1)[0].trim();
        const match = /^([^:]+):\s*(.*)$/.exec(line);
        if (!match) continue;
        const field = match[1].trim().toLowerCase();
        const value = match[2].trim();
        if (field === 'user-agent') {
            if (directivesStarted) names = [];
            names.push(value.toLowerCase());
            directivesStarted = false;
            continue;
        }
        directivesStarted = true;
        if (/^(allow|disallow)$/i.test(field) && value && names.length) {
            rules.push({ names, value, allow: /^allow$/i.test(field) });
        }
    }
    const target = rules.some((rule) => rule.names.includes(agent.toLowerCase()))
        ? agent.toLowerCase()
        : '*';
    const match = rules
        .filter(({ names, value }) => {
            if (!names.includes(target)) return false;
            if (value.length > 512 || (value.match(/\*/g) || []).length > 4) {
                throw new Error('Unsupported robots rule. Review the source before retrying.');
            }
            const pattern = value
                .replace(/\$$/, '')
                .split('*')
                .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
                .join('.*');
            return new RegExp('^' + pattern + (value.endsWith('$') ? '$' : '')).test(path);
        })
        .sort((a, b) => b.value.length - a.value.length || Number(b.allow) - Number(a.allow))[0];
    return match?.allow ?? true;
}

async function readPublicPage(uri, { robots = null, maxBytes, signal, redirects = 3 } = {}) {
    const url = new URL(uri);
    if (
        url.origin !== officialOrigin ||
        url.username ||
        url.password ||
        url.search ||
        (robots !== null && !robotsAllows(robots, url))
    )
        throw new Error('Source destination or robots policy denied the request');
    const response = await fetch(url, {
        headers: { 'User-Agent': agent + '/1.0' },
        signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)].filter(Boolean)),
        redirect: 'manual',
    });
    if (
        [301, 302, 303, 307, 308].includes(response.status) &&
        redirects > 0 &&
        response.headers.has('location')
    ) {
        await response.body?.cancel();
        return readPublicPage(new URL(response.headers.get('location'), url), {
            robots,
            maxBytes,
            signal,
            redirects: redirects - 1,
        });
    }
    if (url.pathname === '/robots.txt' && response.status === 404) {
        await response.body?.cancel();
        return '';
    }
    if (!response.ok) {
        await response.body?.cancel();
        throw new Error(`HTTP ${response.status} for ${url.pathname}`);
    }

    const chunks = [];
    let size = 0;
    for await (const chunk of response.body) {
        size += chunk.length;
        if (size > maxBytes)
            throw new Error(`Response size exceeded the limit for ${url.pathname}`);
        chunks.push(chunk);
    }
    return Buffer.concat(chunks).toString('utf8');
}

export function updateCatalog(catalog, program, candidate) {
    const scopeIndex = ({ department, academicYear }) =>
        department === program.department && academicYear === program.academicYear;
    const updated = catalog.map((course) => {
        const previous = course.curricula.find(scopeIndex);
        const next = candidate.get(course.code);
        if (previous && !next)
            throw new Error(
                `Course ${course.code} is missing from the new catalog. Review the source before replacing the cache.`,
            );
        if (!next) return course;
        if (previous) {
            for (const field of ['semester', 'credits', 'lecture', 'tutorial', 'lab']) {
                if (previous[field] !== null && next[field] === null) {
                    throw new Error(
                        `Course ${course.code} lost ${field}. Review the source before replacing the cache.`,
                    );
                }
            }
        }
        const requirementsUnchanged =
            previous?.requirementsText === next.requirementsText && Boolean(next.requirementsText);
        const curriculum = {
            ...next,
            // Keep the previously reviewed type if the source shows the course in the same semester without an explicit type.
            elective:
                next.elective ?? (previous?.semester === next.semester ? previous.elective : null),
            prerequisites: requirementsUnchanged ? previous.prerequisites : null,
            corequisites: requirementsUnchanged ? previous.corequisites : null,
        };
        const curricula = [...course.curricula];
        const index = curricula.findIndex(scopeIndex);
        if (index < 0) curricula.push(curriculum);
        else curricula[index] = curriculum;
        return withDefaultScope(course.code, course.lecturers, curricula);
    });
    const known = new Set(catalog.map((course) => course.code));
    for (const [code, scope] of candidate) {
        if (!known.has(code)) updated.push(withDefaultScope(code, [], [scope]));
    }
    return updated;
}

function withDefaultScope(code, lecturers, curricula) {
    const { name, semester, elective, credits, lecture, tutorial, lab } = curricula[0];
    return {
        code,
        name,
        lecturers,
        curricula,
        semester,
        elective,
        credits,
        lecture,
        tutorial,
        lab,
    };
}

async function readCatalog() {
    return JSON.parse(await readFile(catalogPath, 'utf8'));
}

export async function refresh(department, apply = false, { signal } = {}) {
    const { ACADEMIC_PROGRAMS: programs, CATALOG: catalog } = await readCatalog();
    const selected =
        department === 'all' ? programs : programs.filter((item) => item.department === department);
    if (!selected.length)
        throw new Error(
            `Specify all or one of ${programs.map((item) => item.department).join(', ')}`,
        );
    const robots = await readPublicPage(officialOrigin + '/robots.txt', {
        maxBytes: 200_000,
        signal,
    });
    if (/<!doctype html|<html/i.test(robots))
        throw new Error('robots.txt did not return a rules file');
    const candidates = [];
    for (const program of selected) {
        const html = await readPublicPage(program.sourceUrl, {
            robots,
            maxBytes: 2_000_000,
            signal,
        });
        const record = { ...program, retrievedAt: new Date().toISOString() };
        const candidate = parseCurriculum(html, record);
        updateCatalog(catalog, record, candidate);
        candidates.push({ program, record, candidate });
        console.log(
            `Validated ${candidate.size} course records for ${program.department} (${record.academicYear}).`,
        );
    }
    if (!apply) return;

    signal?.throwIfAborted();
    const lockPath = catalogPath + '.lock';
    const lock = await open(lockPath, 'wx');
    const temporary = catalogPath + '.' + process.pid + '.tmp';
    let snapshot;
    try {
        const {
            ACADEMIC_PROGRAMS: currentPrograms,
            CATALOG: currentCatalog,
            TIMETABLE_OBSERVATION: observation,
        } = await readCatalog();
        let updated = currentCatalog;
        const changed = new Map();
        for (const { program, record, candidate } of candidates) {
            const current = currentPrograms.find((item) => item.department === program.department);
            if (
                !current ||
                current.sourceUrl !== program.sourceUrl ||
                current.retrievedAt !== program.retrievedAt ||
                current.academicYear !== program.academicYear
            ) {
                throw new Error(
                    'This curriculum changed during the refresh. Start again from the updated snapshot.',
                );
            }
            updated = updateCatalog(updated, record, candidate);
            changed.set(record.department, record);
        }
        const updatedPrograms = currentPrograms.map((item) => changed.get(item.department) || item);
        const output = JSON.stringify(
            { ...(await readCatalog()), ACADEMIC_PROGRAMS: updatedPrograms, CATALOG: updated },
            null,
            2,
        );
        await writeFile(temporary, output, { flag: 'wx' });
        signal?.throwIfAborted();
        await rename(temporary, catalogPath);
        const count = candidates.reduce((total, { candidate }) => total + candidate.size, 0);
        const retrievedAt = candidates.at(-1).record.retrievedAt;
        snapshot = { department, count, retrievedAt, catalog: updated, programs: updatedPrograms };
    } finally {
        const operations = await Promise.allSettled([
            lock.close(),
            rm(temporary, { force: true }),
            rm(lockPath, { force: true }),
        ]);
        if (operations.some((outcome) => outcome.status === 'rejected')) {
            console.error(
                'Refresh cleanup failed. Check the catalog lock and temporary file before retrying.',
            );
        }
    }
    console.log('Updated the cached curriculum.');
    return snapshot;
}

export async function runRefresh(department, options) {
    try {
        if (options.some((option) => option !== '--apply'))
            throw new Error('Use only --apply to replace the cached curriculum');
        await refresh(department, options.includes('--apply'));
    } catch (error) {
        console.error(error.cause?.message || error.message);
        console.error('The existing catalog was retained.');
        process.exitCode = 1;
    }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    await runRefresh(process.argv[2], process.argv.slice(3));
}
