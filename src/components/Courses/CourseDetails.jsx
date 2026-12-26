import { useContext } from 'react';
import { Context } from '../../Context.js';
function CourseDetails({ c, personal }) {
    const { t, setSelected } = useContext(Context);
    return (
        <details>
            <summary>
                {c.id} · {c.name} — {t('credits')} {c.credits ?? '—'}
            </summary>
            <p>
                {t('year')} {c.year ?? '—'} · {t('semester')} {c.semester ?? '—'} ·{' '}
                {c.lecturers?.join(', ')}
            </p>
            <p>
                {t('prerequisites')} ·{' '}
                {c.requirementsText ||
                    c.prerequisites?.join(', ') ||
                    (c.prerequisites ? '—' : t('check manually'))}
            </p>
            <p>
                {t('corequisites')} · {c.corequisites?.join(', ') || '—'}
            </p>
            <p>
                {t('hours')} · {[c.lecture, c.tutorial, c.lab].map((x) => x ?? '—').join(' / ')} ·{' '}
                {c.academicYear} · {c.retrievedAt?.slice(0, 10)}
            </p>
            <p>{c.description}</p>
            <div className="links">
                <a href={c.sourceUrl} target="_blank" rel="noreferrer">
                    {t('source')}
                </a>
                {personal &&
                    ['grades', 'schedule'].map((k) => (
                        <a key={k} href={'#/' + k} onClick={() => setSelected(c.id, k)}>
                            {t(k)}
                        </a>
                    ))}
            </div>
        </details>
    );
}
export default CourseDetails;
