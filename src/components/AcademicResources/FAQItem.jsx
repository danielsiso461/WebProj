import { useContext } from 'react';
import { Context } from '../../Context.js';
function FAQItem({ item }) {
    const { t, data } = useContext(Context);
    return (
        <details>
            <summary>{item.question}</summary>
            <p>{item.answer}</p>
            {item.url && <a href={item.url}>{t('source')}</a>}
            {data.sources
                .filter((s) => item.sourceIds?.includes(s.id))
                .map((s) => (
                    <a className="block" key={s.id} href={s.url}>
                        {s.title}
                    </a>
                ))}
        </details>
    );
}
export default FAQItem;
