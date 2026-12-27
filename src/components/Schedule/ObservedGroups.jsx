import { useContext, useState } from 'react';
import { Context } from '../../Context.js';
import { conflicts } from '../../../public/core';
function ObservedGroups({ historical }) {
    const { t } = useContext(Context);
    const [ids, setIds] = useState([]);
    const selected = historical.sections.filter((g) => ids.includes(g.id));
    const overlap = selected.some((g, i) =>
        selected
            .slice(i + 1)
            .some((h) => g.semester === h.semester && conflicts(g.meetings, h.meetings)),
    );
    return (
        <details>
            <summary>
                {t('historical')} · {historical.retrievedAt}
            </summary>
            {overlap && <p role="alert">{t('overlap')}</p>}
            {historical.sections.map((g) => (
                <label key={g.id} className="block">
                    <input
                        type="checkbox"
                        checked={ids.includes(g.id)}
                        onChange={() =>
                            setIds(
                                ids.includes(g.id)
                                    ? ids.filter((id) => id !== g.id)
                                    : [...ids, g.id],
                            )
                        }
                    />
                    {g.courseName} · {g.sectionId} · {g.type}{' '}
                    {g.meetings.map((m) => m.day + 1 + ' ' + m.start + '–' + m.end).join(', ')}
                </label>
            ))}
        </details>
    );
}
export default ObservedGroups;
