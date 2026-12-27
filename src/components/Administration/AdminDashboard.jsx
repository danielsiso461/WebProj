import AcademicConsole from './AcademicConsole';
import { useContext, useState } from 'react';
import { Context } from '../../Context.js';
import DataManagement from './DataManagement';
import FeedbackManagement from './FeedbackManagement';
import UsageStatistics from './UsageStatistics';
import { api } from '../../DataAccess/APIClient';
function AdminDashboard() {
    const { t, data, run, reload, setNotice, refresh } = useContext(Context);
    const [section, setSection] = useState('statistics');
    const [password, setPassword] = useState('');
    const [department, setDepartment] = useState('all');
    const [status, setStatus] = useState('');
    const pages = {
        statistics: UsageStatistics,
        resources: DataManagement,
        announcements: DataManagement,
        feedback: FeedbackManagement,
        catalog: AcademicConsole,
        chat: AcademicConsole,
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
            <Screen key={section} section={section} announcements={section === 'announcements'} />
            <details className="ui-surface">
                <summary>{t('refresh catalog')}</summary>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        run(async () => {
                            setStatus('loading');
                            try {
                                await api('admin/catalog-refresh', { department, password });
                                setStatus('saved');
                            } catch (e) {
                                setStatus('error');
                                throw e;
                            } finally {
                                setPassword('');
                            }

                            reload();
                            setNotice('saved');
                        });
                    }}
                >
                    <select
                        aria-label={t('program')}
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                    >
                        <option value="all">{t('all')}</option>
                        {data.catalog.ACADEMIC_PROGRAMS.map((p) => (
                            <option key={p.department} value={p.department}>
                                {p.department}
                            </option>
                        ))}
                    </select>
                    {status && <p role="status">{t(status)}</p>}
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
