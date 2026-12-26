export const departments = {
    'bsc-software': 'softwareEngineering',
    'bsc-software2': 'informationSystems',
    'bsc3-software': 'computerScience',
};
export function getCourses(data, language) {
    const department = departments[data.bundle.programId];
    const original = data.bundle.academic?.courses || [];
    if (!department) return original;
    return data.catalog.CATALOG.flatMap(({ code, lecturers, curricula }) => {
        const c = curricula.find(
            (x) =>
                x.department === department &&
                (!data.bundle.entryYear || x.academicYear === data.bundle.entryYear),
        );
        if (!c) return [];
        const base = original.find((x) => x.id === code);
        return [
            {
                ...base,
                ...c,
                id: code,
                lecturers,
                original: c.name,
                name: data.catalog.courseNames[code]?.[language] || c.name,
                year: c.semester ? Math.ceil(c.semester / 2) : base?.year,
                semester: c.semester ? ((c.semester - 1) % 2) + 1 : base?.semester,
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
