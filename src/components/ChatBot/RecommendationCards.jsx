import { useContext } from 'react';
import { Context } from '../../Context';
import { translateReply } from '../../Localization/recommendations';
import CourseDetails from '../Courses/CourseDetails';
function RecommendationCards({ items }) {
    const { courses, eligible, t, lang, user } = useContext(Context);
    const cards = items || eligible.map((c) => ({ code: c.id }));
    const label = (k) => translateReply(lang, 'recommend.' + k);
    return (
        <section className="chat-recommendations">
            {!items && <h2>{t('recommendations')}</h2>}
            {!cards.length && t('empty')}
            {cards.map((item) => {
                const c = courses.find((c) => c.id === item.code);
                if (!c)
                    return (
                        <p key={item.code}>
                            {item.code} · {label('unknown')}
                        </p>
                    );
                return (
                    <div className="chat-recommendation ui-surface" key={item.code}>
                        <CourseDetails c={c} personal={user.role === 'Student'} />
                        <p>
                            {t('semester')} {c.term ?? '—'} ·{' '}
                            {label(
                                c.elective == null
                                    ? 'unknown'
                                    : c.elective
                                      ? 'type.elective'
                                      : 'type.required',
                            )}
                        </p>
                        {item.reason && (
                            <p>
                                {label('reason.' + item.reason)} ·{' '}
                                {label('eligibility.' + item.eligibility)} {item.unmet?.join(', ')}
                            </p>
                        )}
                        {['planned', 'gradeOnly', 'workloadUnknown'].map(
                            (k) => item[k] && <p key={k}>{label(k)}</p>,
                        )}
                        <small>{label('availability.unverified')}</small>
                    </div>
                );
            })}
        </section>
    );
}
export default RecommendationCards;
