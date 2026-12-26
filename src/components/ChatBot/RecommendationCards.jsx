import { useContext } from 'react';
import { Context } from '../../Context.js';
function RecommendationCards() {
    const { eligible, t, setSelected } = useContext(Context);
    return (
        <section className="ui-surface">
            <h2>{t('recommendations')}</h2>
            {!eligible.length && t('empty')}
            <div className="links">
                {eligible.map((c) => (
                    <a key={c.id} onClick={() => setSelected(c.id, 'schedule')} href="#/schedule">
                        {c.name} · {c.credits ?? '—'}
                    </a>
                ))}
            </div>
        </section>
    );
}
export default RecommendationCards;
