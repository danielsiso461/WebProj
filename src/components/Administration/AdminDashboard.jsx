import { useContext, useState } from 'react';
import { Context } from '../../Context.js';
import DataManagement from './DataManagement';
import FeedbackManagement from './FeedbackManagement';
import UsageStatistics from './UsageStatistics';
import { api } from '../../DataAccess/APIClient';
function AdminDashboard() {
    const { t, run, reload, setNotice, refresh } = useContext(Context);
    const [section, setSection] = useState('statistics');
    const [password, setPassword] = useState('');
    const pages = {
        statistics: UsageStatistics,
        resources: DataManagement,
        announcements: DataManagement,
        feedback: FeedbackManagement,
    };
    const Screen = pages[section];
    return (
        <>
            <h1>{t('admin')}</h1>
            <div className="links">
                {Object.keys(pages).map((key) => (
                    <button
                        key={key}
                        aria-pressed={section === key}
                        onClick={() => {
                            setSection(key);
                            run(refresh);
                        }}
                    >
                        {t(key)}
                    </button>
                ))}
            </div>
            <Screen key={section} announcements={section === 'announcements'} />
            <details className="ui-surface">
                <summary>{t('refresh catalog')}</summary>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        run(async () => {
                            await api('admin/catalog-refresh', { department: 'all', password });
                            setPassword('');
                            reload();
                            setNotice('saved');
                        });
                    }}
                >
                    <input
                        type="password"
                        required
                        aria-label={t('password')}
                        autoComplete="off"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                    <button>{t('refresh catalog')}</button>
                </form>
            </details>
        </>
    );
}
export default AdminDashboard;
