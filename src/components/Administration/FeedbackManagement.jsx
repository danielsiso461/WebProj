import { useContext, useState } from 'react';
import { Context } from '../../Context.js';
import Fields from '../Fields';
function FeedbackManagement() {
    const { user, t, data } = useContext(Context);
    const [filters, setFilters] = useState({});
    const rows = user.feedback.filter((r) =>
        Object.entries(filters).every(([key, value]) => {
            if (!value) return true;
            if (key === 'from') return r.date.slice(0, 10) >= value;
            if (key === 'to') return r.date.slice(0, 10) <= value;
            if (key === 'search') return r.comment.toLowerCase().includes(value.toLowerCase());
            return String(r[key]) === value;
        }),
    );
    function options(field) {
        return {
            '': t('all'),
            ...Object.fromEntries(user.feedback.map((r) => [r[field], t(r[field])])),
        };
    }
    return (
        <section className="ui-surface">
            <h2>
                {t('feedback')} · {rows.length}
            </h2>
            <div className="fields">
                <Fields
                    values={filters}
                    change={setFilters}
                    fields={{
                        search: { type: 'search' },
                        score: { label: 'rating', options: options('score') },
                        kind: { label: 'type', options: options('kind') },
                        topic: { options: options('topic') },
                        mode: { options: options('mode') },
                        program: {
                            options: {
                                '': t('all'),
                                ...Object.fromEntries(data.programs.map((p) => [p.id, p.name])),
                            },
                        },
                        from: { type: 'date' },
                        to: { type: 'date' },
                    }}
                />
            </div>
            {rows.map((r) => (
                <p className="row" key={r.target}>
                    {r.date.slice(0, 10)} · {t(r.kind)} · {t(r.topic)} · {t(r.mode)} · {r.score} ·{' '}
                    {r.comment}
                </p>
            ))}
        </section>
    );
}
export default FeedbackManagement;
