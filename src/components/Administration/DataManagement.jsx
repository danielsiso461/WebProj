import { useContext, useState } from 'react';
import { Context } from '../../Context.js';
import AnnouncementEditor from '../Announcements/AnnouncementEditor';
import { api } from '../../DataAccess/APIClient';
function DataManagement({ announcements }) {
    const { t, user, refresh, run, setNotice } = useContext(Context);
    const [editing, setEditing] = useState(null);
    async function change(record) {
        await api('admin/records', record);
        await refresh();
        setEditing(null);
        setNotice('saved');
    }
    return (
        <section className="ui-surface">
            <button
                onClick={() =>
                    setEditing({
                        kind: announcements ? 'announcement' : 'faq',
                        title: '',
                        text: '',
                        program: '',
                        published: false,
                    })
                }
            >
                {t('new')}
            </button>
            {editing && (
                <AnnouncementEditor
                    key={editing.id || 'new'}
                    initial={editing}
                    save={change}
                    cancel={() => setEditing(null)}
                />
            )}
            {user.records
                .filter((r) => (r.kind === 'announcement') === announcements)
                .map((r) => (
                    <div className="row" key={r.id}>
                        <div>
                            {t(r.kind)} · {r.title}{' '}
                            {announcements && t(r.published ? 'publish' : 'draft')} {r.date}
                            <p>{r.text}</p>
                        </div>
                        <button onClick={() => setEditing(r)}>{t('edit')}</button>
                        <button onClick={() => run(() => change({ remove: r.id }))}>
                            {t('remove')}
                        </button>
                    </div>
                ))}
        </section>
    );
}
export default DataManagement;
