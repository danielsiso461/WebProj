import SourceReport from './SourceReport';
import { useContext } from 'react';
import { Context } from '../../Context.js';
import FAQList from './FAQList';
import FormsList from './FormsList';
function ResourcesPage() {
    const { t } = useContext(Context);
    return (
        <>
            <h1>{t('resources')}</h1>
            <FAQList />
            <FormsList />
            <SourceReport />
        </>
    );
}
export default ResourcesPage;
