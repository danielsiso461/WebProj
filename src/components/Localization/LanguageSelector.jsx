import { useContext } from 'react';
import { Context } from '../../Context.js';
function LanguageSelector() {
    const { lang, setLang, t } = useContext(Context);
    return (
        <select aria-label={t('language')} value={lang} onChange={(e) => setLang(e.target.value)}>
            <option value="he">עברית</option>
            <option value="ar">العربية</option>
            <option value="en">English</option>
        </select>
    );
}
export default LanguageSelector;
