import { useContext } from 'react';
import { Context } from '../../Context';
import CourseDetails from '../Courses/CourseDetails';
function PlanningList() {
    const { study, courses, t } = useContext(Context);
    const items = courses.filter((c) => study.shortlist?.includes(c.id));
    if (!items.length) return null;
    return (
        <section className="ui-surface">
            <h2>{t('shortlist')}</h2>
            {items.map((c) => (
                <CourseDetails key={c.uid} c={c} personal />
            ))}
        </section>
    );
}
export default PlanningList;
