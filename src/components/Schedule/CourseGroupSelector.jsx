import { useContext, useState } from 'react';
import { Context } from '../../Context.js';
import Fields from '../Fields';
function CourseGroupSelector({ relevant, plan, store }) {
    const { t, schedule: selected, setSelected, run, study } = useContext(Context);
    const [form, setForm] = useState({ day: 0, start: '', end: '', group: '', lecturer: '' });
    const course = relevant.find((c) => c.id === selected) || relevant[0];
    const missing =
        course?.corequisites?.filter(
            (id) => study.progress?.[id] !== 'completed' && !plan.some((g) => g.courseId === id),
        ) || [];
    function add(e) {
        e.preventDefault();
        run(async () => {
            if (form.start >= form.end) throw Error('invalid');
            const { day, start, end, group, lecturer } = form;
            await store([
                ...plan.filter((g) => g.courseId !== course.id),
                {
                    courseId: course.id,
                    name: course.name,
                    credits: course.credits,
                    manual: true,
                    id: group,
                    lecturer,
                    meetings: [{ day, start, end }],
                },
            ]);
        });
    }
    return (
        <section className="ui-surface">
            <h2>{t('manual plan only')}</h2>
            {!course ? (
                t('empty')
            ) : (
                <form className="fields" onSubmit={add}>
                    <label>
                        {t('course')}
                        <select value={course.id} onChange={(e) => setSelected(e.target.value)}>
                            {relevant.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.id} · {c.name}
                                </option>
                            ))}
                        </select>
                    </label>
                    <Fields
                        values={form}
                        change={setForm}
                        fields={{
                            group: { required: true },
                            lecturer: {},
                            day: { options: { 0: 1, 1: 2, 2: 3, 3: 4, 4: 5, 5: 6 } },
                            start: { type: 'time', required: true },
                            end: { type: 'time', required: true },
                        }}
                    />
                    {missing.length > 0 && (
                        <p>
                            {t('corequisites')} {missing.join(', ')}
                        </p>
                    )}
                    <button disabled={!!missing.length}>{t('save')}</button>
                </form>
            )}
        </section>
    );
}
export default CourseGroupSelector;
