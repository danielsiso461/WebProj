import { useContext } from 'react';
import { Context } from '../../Context.js';
import AnalyticsCharts from './AnalyticsCharts';
import ReportsExport from './ReportsExport';
function UsageStatistics() {
    const { user, t, data } = useContext(Context);
    const charts = {
        ...user.charts,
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
            <ReportsExport charts={charts} />
            <div className="analytics-grid">
                {Object.entries(charts).map(([title, values]) => (
                    <AnalyticsCharts key={title} title={title} values={values} />
                ))}
            </div>
        </section>
    );
}
export default UsageStatistics;
