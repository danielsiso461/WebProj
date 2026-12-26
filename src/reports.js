export function csv(rows) {
    return rows
        .map((row) =>
            row
                .map(
                    (x) =>
                        '"' +
                        String(x ?? '')
                            .replace(/^[\t\r =+@-]/, "'$&")
                            .replaceAll('"', '""') +
                        '"',
                )
                .join(','),
        )
        .join('\r\n');
}
export function reports(user, charts, t) {
    const records = (kind) => [
        ['Title', 'Program', 'Date', 'Link'],
        ...user.records
            .filter((r) => r.kind === kind)
            .map((r) => [r.title, r.program, r.date, r.url]),
    ];
    const counts = (key) => [['Label', 'Count'], ...Object.entries(charts[key])];
    return {
        activity: [
            ['SW-BOT', 'Label', 'Count'],
            ...user.stats.map((r) => [t('statistics'), t(r.kind), r.count]),
            ...Object.entries(charts).flatMap(([key, values]) =>
                Object.entries(values).map(([label, n]) => [t(key), label, n]),
            ),
        ],
        feedback: [
            ['Date', 'Type', 'Program', 'Topic', 'Mode', 'Score', 'Comment'],
            ...user.feedback.map((r) => [
                r.date,
                r.kind,
                r.program,
                r.topic,
                r.mode,
                r.score,
                r.comment,
            ]),
        ],
        rating: counts('rating'),
        topic: counts('question'),
        program: counts('program'),
        announcements: records('announcement'),
        faq: records('faq'),
        coverage: counts('courses'),
    };
}
