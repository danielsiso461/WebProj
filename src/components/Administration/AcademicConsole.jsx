import { useContext, useState, useEffect } from 'react';
import { Context } from '../../Context';
import { departments, getCourses } from '../../academic';
import { loadPublic } from '../../DataAccess/OfflineCache';
import Fields from '../Fields';
import Chat from '../ChatBot/Chat';
import CourseDetails from '../Courses/CourseDetails';
function AcademicConsole({ section }) {
    const ctx = useContext(Context);
    const [choice, setChoice] = useState({ program: 'bsc-software', semester: 1 });
    const [bundle, setBundle] = useState(ctx.data.bundle);
    const [chats, setChats] = useState([]);
    const [filter, setFilter] = useState(false);
    const { data, t, lang, setNotice } = ctx;
    const { program, semester } = choice;
    const entryYear = '2026-2027';
    useEffect(() => {
        let active = true;
        loadPublic('program-data?program=' + program + '&year=' + entryYear)
            .then((r) => {
                if (active) setBundle(r.data);
            })
            .catch(() => setNotice('error'));
        return () => {
            active = false;
        };
    }, [program]);
    const info = data.catalog.ACADEMIC_PROGRAMS.find(
        (p) => p.department === departments[program] && p.academicYear === entryYear,
    );
    const scoped = { ...data, bundle };
    const courses = getCourses(scoped, lang);
    const profile = {
        program,
        entryYear,
        year: Math.ceil(semester / 2),
        semester: ((semester - 1) % 2) + 1,
    };
    const missing = (c) =>
        !c.verified ||
        !c.credits ||
        c.prerequisites == null ||
        c.corequisites == null ||
        !c.term ||
        c.elective == null;
    const options = Object.fromEntries(data.programs.map((p) => [p.id, p.name]));
    return (
        <section>
            <div className="fields ui-surface">
                <Fields
                    values={choice}
                    change={(v) =>
                        setChoice({ ...v, semester: v.program !== program ? 1 : v.semester })
                    }
                    fields={{
                        program: { options },
                        ...(section === 'chat'
                            ? {
                                  semester: {
                                      options: Object.fromEntries(
                                          Array.from({ length: info.semesters }, (_, i) => [
                                              i + 1,
                                              i + 1,
                                          ]),
                                      ),
                                  },
                              }
                            : {}),
                    }}
                />
                <a href={info.sourceUrl}>
                    {info.academicYear} · {info.retrievedAt.slice(0, 10)}
                </a>
            </div>
            {bundle.programId !== program ? (
                t('loading')
            ) : section === 'chat' ? (
                <Context.Provider
                    value={{
                        ...ctx,
                        data: scoped,
                        profile,
                        program,
                        study: {},
                        courses,
                        eligible: [],
                        state: { chats },
                        save: async (patch) => setChats(patch.chats),
                    }}
                >
                    <Chat key={program + semester} />
                </Context.Provider>
            ) : (
                <div className="ui-surface">
                    <label>
                        <input
                            type="checkbox"
                            checked={filter}
                            onChange={(e) => setFilter(e.target.checked)}
                        />{' '}
                        {t('incomplete')} · {courses.filter(missing).length}/{courses.length}
                    </label>
                    {courses
                        .filter((c) => !filter || missing(c))
                        .map((c) => (
                            <CourseDetails key={c.id} c={c} />
                        ))}
                </div>
            )}
        </section>
    );
}
export default AcademicConsole;
