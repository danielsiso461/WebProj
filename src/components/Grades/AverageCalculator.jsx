import { useContext } from 'react';
import { Context } from '../../Context.js';
import GradeInput from './GradeInput';
import { average } from '../../academic';
function AverageCalculator() {
    const { study, t, courses, run, update, setSelected } = useContext(Context);
    const grades = study.grades || {};
    function remove(id) {
        const next = { ...grades };
        delete next[id];
        run(() => update({ grades: next }, 'grades'));
    }
    return (
        <>
            <h1>{t('grades')}</h1>
            <GradeInput />
            <section className="ui-surface">
                <h2>
                    {t('weighted average')} · <output>{average(grades)}</output>
                </h2>
                {Object.entries(grades).map(([id, g]) => (
                    <div className="row" key={id}>
                        {courses.find((c) => c.id === id)?.name || id} · {g.credits} {t('credits')}{' '}
                        · {g.score}
                        <button onClick={() => setSelected(id)}>{t('edit')}</button>
                        <button onClick={() => remove(id)}>{t('remove')}</button>
                    </div>
                ))}
            </section>
        </>
    );
}
export default AverageCalculator;
