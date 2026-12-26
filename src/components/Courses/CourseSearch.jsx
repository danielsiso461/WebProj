import { useContext, useEffect, useState } from 'react';
import { Context } from '../../Context.js';
import CourseList from './CourseList';
import { getCourses } from '../../academic';
import { loadPublic } from '../../DataAccess/OfflineCache';
function CourseSearch() {
    const { t, program, data, user, lang, setNotice } = useContext(Context);
    const [query, setQuery] = useState('');
    const [term, setTerm] = useState('');
    const [type, setType] = useState('');
    const [choice, setChoice] = useState(program);
    const [bundle, setBundle] = useState(data.bundle);
    const [year, setYear] = useState(data.bundle.entryYear);
    const years = data.programs.find((p) => p.id === choice).entryYears;
    useEffect(() => {
        let active = true;
        loadPublic('program-data?program=' + choice + '&year=' + year)
            .then((r) => {
                if (active) setBundle(r.data);
            })
            .catch(() => setNotice('error'));
        return () => {
            active = false;
        };
    }, [choice, year]);
    const list =
        choice === bundle.programId && year === bundle.entryYear
            ? getCourses({ ...data, bundle }, lang)
            : [];
    const results = list.filter(
        (c) =>
            (!type || c.elective === (type === 'elective')) &&
            (!term || Number(term) === c.semester) &&
            [c.id, c.original, c.name, ...(c.lecturers || [])]
                .join(' ')
                .toLowerCase()
                .includes(query.trim().toLowerCase()),
    );
    return (
        <>
            <h1>{t('courses')}</h1>
            <div className="ui-surface fields">
                <label>
                    {t('course, number or lecturer')}
                    <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
                </label>
                <label>
                    {t('program')}
                    <select value={choice} onChange={(e) => setChoice(e.target.value)}>
                        {data.programs.map((p) => (
                            <option key={p.id} value={p.id}>
                                {p.degreeLevel} · {p.name}
                            </option>
                        ))}
                    </select>
                </label>
                <label>
                    {t('semester')}
                    <select value={term} onChange={(e) => setTerm(e.target.value)}>
                        <option value="">{t('all')}</option>
                        <option>1</option>
                        <option>2</option>
                    </select>
                </label>
                <label>
                    {t('type')}
                    <select value={type} onChange={(e) => setType(e.target.value)}>
                        <option value="">{t('all')}</option>
                        <option value="required">{t('required')}</option>
                        <option value="elective">{t('elective')}</option>
                    </select>
                </label>
                <label>
                    {t('entry year')} · {results.length}
                    <select value={year} onChange={(e) => setYear(e.target.value)}>
                        {years.map((y) => (
                            <option key={y.year}>{y.year}</option>
                        ))}
                    </select>
                </label>
            </div>
            {!list.some((c) => c.lecturers?.length) && <p>{t('no lecturer data')}</p>}
            <CourseList courses={results} personal={!!user && program === choice} />
        </>
    );
}
export default CourseSearch;
