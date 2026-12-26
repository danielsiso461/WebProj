import { useContext } from 'react';
import { Context } from '../../Context';
import { departments } from '../../academic';
function CreditSummary() {
    const { profile, study, courses, t, data } = useContext(Context);
    const info = data.catalog.ACADEMIC_PROGRAMS.find(
        (p) =>
            p.department === departments[profile.program] && p.academicYear === profile.entryYear,
    );
    const passed = courses.filter((c) => study.progress?.[c.id] === 'completed');
    return (
        <section className="ui-surface">
            <h2>
                {t('credits')} · {profile.entryYear}
            </h2>
            <p>
                {t('degree minimum')} · {info?.minimumCredits ?? t('unverified')}
            </p>
            <p>
                {t('semester maximum')} · {info?.semesterMaximum ?? t('unverified')}
            </p>
            <p>
                {t('earned')} · {passed.reduce((n, c) => n + (c.credits || 0), 0)}{' '}
                {passed.some((c) => !c.credits) && ' + ?'}
            </p>
            <p>
                {t('personal target')} · {profile.limit || '—'}
            </p>
            {info && (
                <a href={info.sourceUrl}>
                    {t('source')} · {info.retrievedAt.slice(0, 10)}
                </a>
            )}
        </section>
    );
}
export default CreditSummary;
