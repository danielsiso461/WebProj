import { readFile } from 'node:fs/promises';
import { departments, getCourses } from '../src/academic.js';
import { catalog } from '../backend/academics.js';
const data = catalog();
const seen = new Set();
for (const [programId, department] of Object.entries(departments)) {
    const info = data.ACADEMIC_PROGRAMS.find((x) => x.department === department);
    const bundle = JSON.parse(
        await readFile(
            new URL(
                '../data/programs/' + programId + '/' + info.academicYear + '.json',
                import.meta.url,
            ),
        ),
    );
    const courses = getCourses({ catalog: data, bundle }, 'he');
    const counts = {
        programId,
        year: info.academicYear,
        rows: courses.length,
        overlap: 0,
        unverified: 0,
    };
    for (const key of ['credits', 'term', 'prerequisites', 'corequisites', 'elective'])
        counts[key + 'Missing'] = courses.filter((c) => c[key] == null).length;
    for (const c of courses) {
        if (seen.has(c.uid) || c.sourceUrl !== info.sourceUrl || c.term > info.semesters) {
            counts.unverified++;
            process.exitCode = 1;
        }
        if (!c.verified) counts.unverified++;
        seen.add(c.uid);
        const other = bundle.academic.courses.find((x) => x.id === c.id);
        if (!other) continue;
        counts.overlap++;
        for (const key of ['name', 'credits', 'prerequisites', 'corequisites', 'term']) {
            const expected = other[key === 'term' ? 'recommendedSemester' : key];
            if (JSON.stringify(expected) !== JSON.stringify(c[key]))
                counts[key + 'Differences'] = (counts[key + 'Differences'] || 0) + 1;
        }
    }
    console.log(JSON.stringify(counts), info.sourceUrl, info.retrievedAt);
}
