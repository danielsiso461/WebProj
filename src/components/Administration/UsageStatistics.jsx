import Fields from '../Fields';
import { api } from '../../DataAccess/APIClient';
import { useContext, useEffect, useState } from 'react';
import { Context } from '../../Context.js';
import AnalyticsCharts from './AnalyticsCharts';
import ReportsExport from './ReportsExport';
function UsageStatistics() {
    const { user, t, data } = useContext(Context);
    const [filters, setFilters] = useState({});
    const [report, setReport] = useState(user);
    const [error, setError] = useState(false);
    useEffect(() => {
        let active = true;
        if (!Object.values(filters).some(Boolean)) {
            setReport(user);
            setError(false);
            return;
        }
        setReport(null);
        setError(false);
        api('admin/statistics?' + new URLSearchParams(filters))
            .then((result) => {
                if (active) setReport(result);
            })
            .catch(() => {
                if (active) setError(true);
            });
        return () => {
            active = false;
        };
    }, [user, filters]);
    const options = (key) => ({
        '': t('all'),
        ...Object.fromEntries(Object.keys(user.charts[key]).map((k) => [k, t(k)])),
    });
    const charts = {
        ...report?.charts,
        courses: Object.fromEntries(
            data.catalog.ACADEMIC_PROGRAMS.map((p) => [
                p.department,
                data.catalog.CATALOG.filter((c) =>
                    c.curricula.some((r) => r.department === p.department),
                ).length,
            ]),
        ),
    };
    return (
        <section className="printable">
            <h2>{t('statistics')}</h2>
            <div className="links">
                {user.stats.map((s) => (
                    <span key={s.kind}>
                        {t(s.kind)} · {s.count}
                    </span>
                ))}
            </div>
            <div className="fields print:hidden">
                <Fields
                    values={filters}
                    change={setFilters}
                    fields={{
                        from: { type: 'date' },
                        to: { type: 'date' },
                        program: {
                            options: {
                                '': t('all'),
                                ...Object.fromEntries(data.programs.map((p) => [p.id, p.name])),
                            },
                        },
                        topic: { options: options('question') },
                        mode: { options: options('mode') },
                    }}
                />
            </div>
            {!report ? (
                <p>{t(error ? 'error' : 'loading')}</p>
            ) : (
                <>
                    <ReportsExport charts={charts} feedback={report.feedback} />
                    <div className="analytics-grid">
                        {Object.entries(charts).map(([title, values]) => (
                            <AnalyticsCharts key={title} title={title} values={values} />
                        ))}
                    </div>
                </>
            )}{' '}
        </section>
    );
}
export default UsageStatistics;
