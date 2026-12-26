import { useContext } from 'react';
import { Context } from '../../Context.js';
function SchedulePDFExport() {
    const { t } = useContext(Context);
    return <button onClick={() => window.print()}>{t('print PDF')}</button>;
}
export default SchedulePDFExport;
