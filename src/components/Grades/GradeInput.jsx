import { useContext, useState } from 'react';
import { Context } from '../../Context';
function GradeInput() {
    const {
        courses,
        study,
        run,
        t,
        grade: selected,
        setSelected,
        save,
        busy,
    } = useContext(Context);
    const [draft, setDraft] = useState({});
    const c = courses.find((c) => c.id === selected) || courses[0];
    if (!c) return <p>{t('empty')}</p>;
    const score = draft[c.id] ?? study.grades?.[c.id]?.score ?? '';
    function submit(e) {
        e.preventDefault();
        if (score === '' || !c.credits) return;
        run(async () => {
            await save({ courseId: c.id, score: Number(score) }, 'grades');
            setDraft({ ...draft, [c.id]: undefined });
        });
    }
    return (
        <form className="ui-surface fields" onSubmit={submit}>
            <label>
                {t('course')}
                <select value={c.id} onChange={(e) => setSelected(e.target.value)}>
                    {courses.map((x) => (
                        <option key={x.id} value={x.id}>
                            {x.id} · {x.name}
                        </option>
                    ))}
                </select>
            </label>
            <div>
                {t('credits')} · <strong data-credits="">{c.credits ?? t('unverified')}</strong>
                <br />
                <a href={c.sourceUrl} target="_blank" rel="noreferrer">
                    {t('source')} · {c.academicYear}
                </a>
            </div>
            <label>
                {t('grade')}
                <input
                    name="score"
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    required
                    disabled={!c.credits}
                    value={score}
                    onChange={(e) => setDraft({ ...draft, [c.id]: e.target.value })}
                />
            </label>
            <button disabled={busy || !c.credits || score === ''}>{t('save')}</button>
        </form>
    );
}
export default GradeInput;
