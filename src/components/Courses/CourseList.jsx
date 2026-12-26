import { useContext } from 'react';
import { Context } from '../../Context.js';
import CourseDetails from './CourseDetails';
function CourseList({ courses, personal }) {
    const { t } = useContext(Context);
    return (
        <section className="ui-surface">
            {courses.length
                ? courses.map((course) => (
                      <CourseDetails key={course.id} c={course} personal={personal} />
                  ))
                : t('empty')}
        </section>
    );
}
export default CourseList;
