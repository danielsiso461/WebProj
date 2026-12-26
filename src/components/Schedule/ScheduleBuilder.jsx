import PlanningList from './PlanningList';
import ObservedGroups from './ObservedGroups';
import { useEffect, useContext, useState } from 'react';
import { Context } from '../../Context.js';
import CourseGroupSelector from './CourseGroupSelector';
import SchedulePDFExport from './SchedulePDFExport';
import Fields from '../Fields';
import { validateData, generateSchedules, conflicts } from '../../../public/core';
import { planningAvailability } from '../../../public/planning';
import { checkProgramImport } from '../../../public/programs';
import { available } from '../../academic';
function ScheduleBuilder() {
    const { data, schedule, program, courses, profile, study, run, update, t, lang } =
        useContext(Context);
    const [term, setTerm] = useState({ year: profile.year || 1, semester: profile.semester || 1 });
    const [imported, setImported] = useState(null);
    const [choices, setChoices] = useState([]);
    const [days, setDays] = useState([0, 1, 2, 3, 4, 5]);
    const [limit, setLimit] = useState(profile.limit || '');
    useEffect(() => {
        setTerm({ year: profile.year || 1, semester: profile.semester || 1 });
        setLimit(profile.limit || '');
        reset();
    }, [profile.year, profile.semester, profile.limit]);
    useEffect(() => {
        reset();
    }, [study.progress]);
    useEffect(() => {
        const c = courses.find((x) => x.id === schedule);
        if (c?.year && c.semester) {
            setTerm({ year: c.year, semester: c.semester });
            reset();
        }
    }, [schedule]);
    const [problem, setProblem] = useState('');
    const [selection, setSelection] = useState([]);
    const key = term.year + '-' + term.semester;
    const plan = (study.plans?.[key] || []).map((g) => ({
        ...g,
        credits: courses.find((c) => c.id === g.courseId)?.credits ?? null,
    }));
    const academic = imported || data.bundle.academic;
    const completed = Object.keys(study.progress || {}).filter(
        (id) => study.progress[id] === 'completed',
    );
    const options = {
        ...term,
        academicYear: '2026-2027',
        planningConfig: data.windows,
        completed,
        days,
    };
    const gate = planningAvailability(academic, options, data.windows);
    const relevant = available(imported?.courses || courses, term, study);
    const historical = data.bundle.observed;
    const total = plan.reduce((sum, g) => sum + (g.credits || 0), 0);
    async function store(rows) {
        rows = rows.map((g) => ({
            ...g,
            credits: courses.find((c) => c.id === g.courseId)?.credits ?? null,
        }));
        if (rows.some((g, i) => rows.slice(i + 1).some((h) => conflicts(g.meetings, h.meetings))))
            throw Error('overlap');
        if (rows.length >= plan.length && limit && rows.some((g) => g.credits == null))
            throw Error('check manually');
        if (
            rows.length >= plan.length &&
            limit &&
            rows.reduce((s, g) => s + (g.credits || 0), 0) > Number(limit)
        )
            throw Error('credit limit');
        await update({ plans: { ...study.plans, [key]: rows } }, 'schedule');
    }
    function generate() {
        const result = generateSchedules(academic, { ...options, selected: selection });
        setChoices(result.schedules);
        setProblem(result.error || '');
    }
    function reset() {
        setSelection([]);
        setChoices([]);
        setProblem('');
    }
    return (
        <>
            <h1>{t('schedule')}</h1>
            <section className="ui-surface fields">
                <Fields
                    values={term}
                    change={(v) => {
                        setTerm(v);
                        reset();
                    }}
                    fields={{
                        year: {
                            options: {
                                1: 1,
                                2: 2,
                                3: 3,
                                ...(program === 'bsc3-software' ? {} : { 4: 4 }),
                            },
                        },
                        semester: { options: { 1: 1, 2: 2 } },
                    }}
                />
                <label>
                    {t('personal target')}
                    <input
                        type="number"
                        min="1"
                        value={limit}
                        onChange={(e) => setLimit(e.target.value)}
                    />
                </label>
            </section>
            <section className="ui-surface">
                <p>
                    {lang === 'he'
                        ? gate.reason
                        : t(gate.enabled ? 'check manually' : 'no verified groups')}
                </p>
                {imported && (
                    <button
                        onClick={() => {
                            setImported(null);
                            reset();
                        }}
                    >
                        {t('cancel')}
                    </button>
                )}
                <label>
                    {t('import JSON')}
                    <input
                        type="file"
                        accept=".json"
                        onChange={(e) => {
                            const file = e.target.files[0];
                            if (file)
                                run(async () => {
                                    const value = checkProgramImport(
                                        validateData(JSON.parse(await file.text())),
                                        program,
                                        '2026-2027',
                                    );
                                    setImported(value);
                                    reset();
                                });
                        }}
                    />
                </label>
                {historical && <ObservedGroups historical={historical} />}
                {gate.enabled && (
                    <>
                        <div className="links">
                            {[0, 1, 2, 3, 4, 5].map((day) => (
                                <label key={day}>
                                    <input
                                        type="checkbox"
                                        checked={days.includes(day)}
                                        onChange={() => {
                                            setChoices([]);
                                            setDays(
                                                days.includes(day)
                                                    ? days.filter((d) => d !== day)
                                                    : [...days, day],
                                            );
                                        }}
                                    />
                                    {t('day')} {day + 1}
                                </label>
                            ))}
                        </div>
                        {relevant.map((c) => (
                            <label key={c.id} className="row">
                                <input
                                    type="checkbox"
                                    checked={selection.includes(c.id)}
                                    onChange={() => {
                                        setChoices([]);
                                        setSelection(
                                            selection.includes(c.id)
                                                ? selection.filter((id) => id !== c.id)
                                                : [...selection, c.id],
                                        );
                                    }}
                                />
                                {c.name} · {c.groups?.map((g) => g.id).join(', ')}
                            </label>
                        ))}
                        <button onClick={generate}>{t('generate')}</button>
                        <p>{problem}</p>
                        {choices.map((rows) => (
                            <button
                                key={JSON.stringify(rows)}
                                onClick={() =>
                                    run(() =>
                                        store(
                                            rows.map((g) => ({
                                                ...g,
                                                manual: gate.mode !== 'planning',
                                                credits: relevant.find((c) => c.id === g.courseId)
                                                    ?.credits,
                                            })),
                                        ),
                                    )
                                }
                            >
                                {rows
                                    .map(
                                        (g) =>
                                            g.name +
                                            ' ' +
                                            g.id +
                                            ' ' +
                                            g.meetings.map((m) => m.start + '–' + m.end),
                                    )
                                    .join(' · ')}
                            </button>
                        ))}
                    </>
                )}
            </section>
            <PlanningList />
            {schedule && !relevant.some((c) => c.id === schedule) && (
                <p role="status">
                    {schedule} · {t('check manually')}
                </p>
            )}
            <CourseGroupSelector relevant={relevant} plan={plan} store={store} />
            <section className="ui-surface printable">
                <h2>
                    {t('schedule')} · {term.year}/{term.semester} · {total} {t('credits')}
                    {plan.some((g) => g.credits == null) && ' + ?'}
                </h2>
                {plan.map((g) => (
                    <div key={g.courseId} className="row">
                        <div>
                            {g.name} · {g.id} · {g.lecturer} {g.manual && t('manual plan only')}
                            {(!relevant.some((c) => c.id === g.courseId) ||
                                (!g.manual && !gate.enabled)) && (
                                <strong>{t('check manually')}</strong>
                            )}
                            {g.meetings.map((m) => (
                                <p key={m.day + m.start}>
                                    {t('day')} {m.day + 1} · {m.start}–{m.end}
                                </p>
                            ))}
                        </div>
                        <button onClick={() => run(() => store(plan.filter((x) => x !== g)))}>
                            {t('remove')}
                        </button>
                    </div>
                ))}
                <SchedulePDFExport />
            </section>
        </>
    );
}
export default ScheduleBuilder;
