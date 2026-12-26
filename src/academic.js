export const departments = {
    'bsc-software': 'softwareEngineering',
    'bsc-software2': 'informationSystems',
    'bsc3-software': 'computerScience',
};
export function officialCurriculum(c) {
    return Boolean(
        c &&
        ['cached-official', 'verified-official'].includes(c.verificationStatus) &&
        /^https:\/\/w3\.braude\.ac\.il\//.test(c.sourceUrl) &&
        Number.isFinite(Date.parse(c.retrievedAt)) &&
        /^\d{4}-\d{4}$/.test(c.academicYear),
    );
}
export function getCourses(data, language) {
    const department = departments[data.bundle.programId];

    if (!department) return [];
    return data.catalog.CATALOG.flatMap(({ code, lecturers, curricula }) => {
        const c = curricula.find(
            (x) =>
                x.department === department &&
                (!data.bundle.entryYear || x.academicYear === data.bundle.entryYear),
        );
        if (!c) return [];
        const verified = officialCurriculum(c);
        return [
            {
                ...c,
                id: code,
                uid: [department, c.academicYear, code].join('/'),
                term: c.semester,
                credits:
                    verified && Number.isFinite(c.credits) && c.credits >= 0 ? c.credits : null,
                verified,
                lecturers,
                original: c.name,
                name: data.catalog.courseNames[code]?.[language] || c.name,
                year: c.semester ? Math.ceil(c.semester / 2) : null,
                semester: c.semester ? ((c.semester - 1) % 2) + 1 : null,
            },
        ];
    });
}
export function available(courses, profile, study) {
    return courses.filter(
        (c) =>
            c.year === profile.year &&
            c.semester === profile.semester &&
            study.progress?.[c.id] !== 'completed' &&
            c.prerequisites?.every((id) => study.progress?.[id] === 'completed'),
    );
}
export function average(grades) {
    const rows = Object.values(grades);
    return rows.length
        ? (
              rows.reduce((s, g) => s + g.score * g.credits, 0) /
              rows.reduce((s, g) => s + g.credits, 0)
          ).toFixed(2)
        : '—';
}
