import { useContext } from 'react';
import { Context } from '../../Context.js';
import AnnouncementItem from './AnnouncementItem';
function AnnouncementList() {
    const { user, t, refresh, run } = useContext(Context);
    const records = user.records.filter((r) => r.kind === 'announcement');
    return (
        <section className="ui-surface">
            <div className="row">
                <h2>{t('announcements')}</h2>
                <button onClick={() => run(refresh)}>↻ {t('retry')}</button>
            </div>
            {!records.length && t('empty')}
            {records.map((r) => (
                <AnnouncementItem key={r.id} item={r} />
            ))}
        </section>
    );
}
export default AnnouncementList;
