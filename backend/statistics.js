// Only aggregate codes and dates leave the server. Never expose questions or grades.
export function statistics(db, feedback) {
    const counts = {
        date: {},
        question: {},
        rating: {},
        answer: {},
        mode: {},
        program: {},
        issues: {},
    };
    function count(series, key) {
        if (typeof key !== 'string' || key.length > 60 || key in Object.prototype) return;
        counts[series][key] = (counts[series][key] || 0) + 1;
    }
    for (const { state } of db.prepare('SELECT state FROM users').iterate()) {
        for (const chat of JSON.parse(state).chats) {
            for (const m of chat.messages) {
                count('date', m.date.slice(0, 10));
                count('question', m.topic);
                count('mode', m.mode);
                count('program', chat.program);
            }
        }
    }
    for (const r of feedback) {
        count(r.kind === 'chat' ? 'rating' : 'answer', String(r.score));
        if (r.score < 0 || (r.kind === 'chat' && r.score <= 2)) count('issues', r.topic);
    }
    return counts;
}
