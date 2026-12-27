import { useContext } from 'react';
import { Context } from '../../Context.js';
import GradeInput from './GradeInput';

function AverageCalculator() {
    const { study, t, courses, run, save, user, setSelected } = useContext(Context);
    const grades = study.grades || {};
    function remove(id) {
        run(() => save({ courseId: id, score: null }, 'grades'));
    }
    return (
        <>
            <h1>{t('grades')}</h1>
            <GradeInput />
            <section className="ui-surface">
                <h2>
                    {t('weighted average')} · <output>{user.summary.average}</output> ·{' '}
                    {user.summary.total} {t('credits')} · {t('estimate')}
                </h2>
                {Object.entries(grades).map(([id, g]) => (
                    <div className="row" key={id}>
                        {courses.find((c) => c.id === id)?.name || id} ·{' '}
                        {courses.find((c) => c.id === id)?.credits ?? t('unverified')}{' '}
                        {t('credits')} · {g.score}
                        <button onClick={() => setSelected(id)}>{t('edit')}</button>
                        <button onClick={() => remove(id)}>{t('remove')}</button>
                    </div>
                ))}
            </section>
        </>
    );
}
export default AverageCalculator;
