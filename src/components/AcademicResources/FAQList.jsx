import { useContext, useState } from 'react';
import { Context } from '../../Context.js';
import FAQItem from './FAQItem';
import { flattenFAQ } from '../../../public/knowledge';
import { combineKnowledge } from '../../../public/programs';
function FAQList() {
    const { t, data, user, program } = useContext(Context);
    const [query, setQuery] = useState('');
    const kb = combineKnowledge(data.knowledge, data.bundle.knowledge, program, '2026-2027');
    const items = [
        ...(user?.records || [])
            .filter((r) => r.kind === 'faq')
            .map((r) => ({ id: r.id, question: r.title, answer: r.text, url: r.url })),
        ...flattenFAQ(kb),
    ];
    return (
        <section className="ui-surface">
            <h2>{t('faq')}</h2>
            <input
                type="search"
                aria-label={t('search')}
                placeholder={t('search')}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
            />
            {items
                .filter((r) =>
                    [r.question, r.answer, r.category, ...(r.keywords || [])]
                        .join(' ')
                        .toLowerCase()
                        .includes(query.toLowerCase()),
                )
                .map((r) => (
                    <FAQItem key={r.id} item={r} />
                ))}
        </section>
    );
}
export default FAQList;
