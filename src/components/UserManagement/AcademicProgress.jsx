import { useContext } from 'react';
import { Context } from '../../Context.js';
function AcademicProgress() {
    const { courses, study, update, run, t } = useContext(Context);
    return (
        <section className="ui-surface">
            <h2>{t('progress')}</h2>
            {courses.map((c) => (
                <label className="row" key={c.id}>
                    {c.id} · {c.name} {study.grades?.[c.id]?.score}
                    <select
                        aria-label={c.name}
                        value={study.progress?.[c.id] || 'pending'}
                        onChange={(e) =>
                            run(() =>
                                update(
                                    { progress: { ...study.progress, [c.id]: e.target.value } },
                                    'progress',
                                ),
                            )
                        }
                    >
                        {['pending', 'completed', 'failed'].map((s) => (
                            <option key={s} value={s}>
                                {t(s)}
                            </option>
                        ))}
                    </select>
                </label>
            ))}
        </section>
    );
}
export default AcademicProgress;
