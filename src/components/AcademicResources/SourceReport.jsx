import { useContext, useState } from 'react';
import { Context } from '../../Context.js';
import { loadPublic } from '../../DataAccess/OfflineCache';
function SourceReport() {
    const { t, run } = useContext(Context);
    const [report, setReport] = useState(null);
    return (
        <details
            onToggle={(e) => {
                if (e.target.open && !report)
                    run(async () => setReport((await loadPublic('source-report')).data));
            }}
        >
            <summary>
                {t('reports')} · {t('source')}
            </summary>
            {report && (
                <>
                    <p>{report.generatedAt}</p>
                    {report.limitations.map((line) => (
                        <p key={line}>{line}</p>
                    ))}
                    {report.records.map((r, i) => (
                        <p key={r.url + i}>
                            <a href={r.url}>{r.linkTitle || r.url}</a> · {r.status} ·{' '}
                            {r.retrievedAt}
                        </p>
                    ))}
                </>
            )}
        </details>
    );
}
export default SourceReport;
