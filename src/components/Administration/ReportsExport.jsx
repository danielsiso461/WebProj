import { useContext, useState } from 'react';
import { Context } from '../../Context.js';
import { reports, csv } from '../../reports';
function ReportsExport({ charts, feedback }) {
    const { user, t } = useContext(Context);
    const [name, setName] = useState('activity');
    const options = reports({ ...user, feedback }, charts, t);
    return (
        <div className="links">
            <label>
                {t('reports')}
                <select value={name} onChange={(e) => setName(e.target.value)}>
                    {Object.keys(options).map((key) => (
                        <option key={key} value={key}>
                            {t(key)}
                        </option>
                    ))}
                </select>
            </label>
            <a
                download={name + '.csv'}
                href={
                    'data:text/csv;charset=utf-8,' +
                    encodeURIComponent('\ufeff' + csv(options[name]))
                }
            >
                CSV ↓
            </a>
            <button onClick={() => window.print()}>{t('print PDF')}</button>
        </div>
    );
}
export default ReportsExport;
