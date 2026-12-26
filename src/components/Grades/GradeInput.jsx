import { useContext, useState } from 'react';
import { Context } from '../../Context.js';
function GradeInput() {
    const { courses, study, update, run, t, grade: selected, setSelected } = useContext(Context);
    const [draft, setDraft] = useState({});
    const c = courses.find((c) => c.id === selected) || courses[0];
    if (!c) return <p>{t('empty')}</p>;
    const grade = draft[c.id] || study.grades?.[c.id] || {};
    const credits = c.credits || grade.credits || '';
    function submit(e) {
        e.preventDefault();
        run(async () => {
            await update(
                {
                    grades: {
                        ...study.grades,
                        [c.id]: { credits: Number(credits), score: Number(grade.score) },
                    },
                    progress: {
                        ...study.progress,
                        [c.id]: grade.status || study.progress?.[c.id] || 'pending',
                    },
                },
                'grades',
            );
            setDraft({ ...draft, [c.id]: undefined });
        });
    }
    return (
        <form className="ui-surface fields" onSubmit={submit}>
            <label>
                {t('course')}
                <select value={c.id} onChange={(e) => setSelected(e.target.value)}>
                    {courses.map((x) => (
                        <option value={x.id} key={x.id}>
                            {x.id} · {x.name}
                        </option>
                    ))}
                </select>
            </label>
            <label>
                {t('credits')}
                <input
                    required
                    type="number"
                    min="0.01"
                    max="100"
                    step="any"
                    readOnly={!!c.credits}
                    value={credits}
                    onChange={(e) =>
                        setDraft({ ...draft, [c.id]: { ...grade, credits: e.target.value } })
                    }
                />
            </label>
            <label>
                {t('grade')}
                <input
                    required
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    value={grade.score ?? ''}
                    onChange={(e) =>
                        setDraft({ ...draft, [c.id]: { ...grade, score: e.target.value } })
                    }
                />
            </label>
            <label>
                {t('progress')}
                <select
                    value={grade.status || study.progress?.[c.id] || 'pending'}
                    onChange={(e) =>
                        setDraft({ ...draft, [c.id]: { ...grade, status: e.target.value } })
                    }
                >
                    {['pending', 'completed', 'failed'].map((v) => (
                        <option key={v} value={v}>
                            {t(v)}
                        </option>
                    ))}
                </select>
            </label>
            <button>{t('save')}</button>
        </form>
    );
}
export default GradeInput;
