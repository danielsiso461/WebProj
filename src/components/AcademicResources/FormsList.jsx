import { useContext } from 'react';
import { Context } from '../../Context.js';
function FormsList() {
    const { user, t, data, program } = useContext(Context);
    return (
        <section className="ui-surface">
            <h2>
                {t('form')} · {t('source')}
            </h2>
            {(user?.records || [])
                .filter((r) => ['document', 'form'].includes(r.kind))
                .map((r) => (
                    <p key={r.id}>
                        <a href={r.file || r.url} download={r.file ? r.title + '.pdf' : undefined}>
                            {r.title}
                        </a>{' '}
                        · {r.text}
                    </p>
                ))}
            {data.sources
                .filter(
                    (s) =>
                        s.status === 'verified' &&
                        (s.id === 'curriculum'
                            ? program === 'bsc-software'
                            : !s.id.match(/^(program|curriculum)-/) ||
                              s.id === 'program-' + program ||
                              s.id === 'curriculum-' + program),
                )
                .map((s) => (
                    <a className="block" key={s.id} href={s.url}>
                        {s.title}
                    </a>
                ))}
        </section>
    );
}
export default FormsList;
