import { localizedPrograms } from '../Localization/programs';
import { Context } from '../Context';
import { useEffect, useState } from 'react';
import { api } from '../DataAccess/APIClient';
import { loadData } from '../DataAccess/OfflineCache';
import { translator } from '../Localization/TranslationService';
import { getCourses, available } from '../academic';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import Login from './UserManagement/Login';
import Register from './UserManagement/Register';
import Profile from './UserManagement/UserProfile';
import Home from './Home/HomePage';
import Courses from './Courses/CourseSearch';
import Grades from './Grades/AverageCalculator';
import Schedule from './Schedule/ScheduleBuilder';
import Resources from './AcademicResources/ResourcesPage';
import Chat from './ChatBot/Chat';
import Admin from './Administration/AdminDashboard';
import Announcements from './Announcements/AnnouncementList';
function App() {
    const [user, setUser] = useState(undefined);
    const [lang, setLang] = useState(localStorage.getItem('language') || 'he');
    const [route, setRoute] = useState(location.hash.slice(2));
    const [data, setData] = useState(null);
    const [notice, setNotice] = useState('');
    const [busy, setBusy] = useState(false);
    const [menu, setMenu] = useState(false);
    const [offline, setOffline] = useState(!navigator.onLine);
    const [revision, setRevision] = useState(0);
    const [grade, setGrade] = useState('');
    const [schedule, setSchedule] = useState('');
    const state = user?.state;
    const profile = state?.profile;
    const program = profile?.program || 'bsc-software';
    useEffect(() => {
        localStorage.setItem('language', lang);
        document.documentElement.lang = lang;
        document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
    }, [lang]);
    useEffect(() => {
        function change() {
            setRoute(location.hash.slice(2));
            setNotice('');
            setMenu(false);
        }
        function network() {
            if (navigator.onLine) refresh().catch(() => setNotice('error'));
            setOffline(!navigator.onLine);
            if (navigator.onLine) setRevision((r) => r + 1);
        }
        window.addEventListener('hashchange', change);
        window.addEventListener('online', network);
        window.addEventListener('offline', network);
        refresh().catch(() => {
            setUser(null);
            setOffline(true);
        });
        return () => {
            window.removeEventListener('hashchange', change);
            window.removeEventListener('online', network);
            window.removeEventListener('offline', network);
        };
    }, []);
    useEffect(() => {
        let current = true;
        loadData(program)
            .then((d) => {
                if (current) setData(d);
            })
            .catch(() => setNotice('error'));
        return () => {
            current = false;
        };
    }, [program, revision]);
    const t = translator(lang);
    const admin = user?.role === 'Admin';
    const pages =
        profile && !profile.program
            ? { profile: Profile }
            : !user && offline
              ? { courses: Courses, resources: Resources }
              : admin
                ? { admin: Admin }
                : user
                  ? {
                        home: Home,
                        profile: Profile,
                        courses: Courses,
                        schedule: Schedule,
                        grades: Grades,
                        chat: Chat,
                        resources: Resources,
                        announcements: Announcements,
                    }
                  : { login: Login, register: Register };
    const page =
        profile && !profile.program
            ? 'profile'
            : Object.hasOwn(pages, route)
              ? route
              : Object.keys(pages)[0];
    useEffect(() => {
        if (user !== undefined && route !== page) location.replace('#/' + page);
    }, [user, page, route]);
    const study = state?.studies[program] || {};
    const courses = data ? getCourses(data, lang) : [];
    const eligible = profile ? available(courses, profile, study) : [];
    function setSelected(id, target = page) {
        if (!id || target === 'grades') setGrade(id);
        if (!id || target === 'schedule') setSchedule(id);
    }
    async function refresh() {
        const session = await api('session');
        setUser(session);
        return session;
    }
    async function run(task) {
        if (busy) return;
        setBusy(true);
        setNotice('');
        try {
            await task();
        } catch (e) {
            if (e.message === 'login') {
                setUser(null);
                setSelected('');
                location.hash = '/login';
                return;
            }
            setNotice(
                [
                    'check manually',
                    'overlap',
                    'credit limit',
                    'duplicate',
                    'stale',
                    'invalid',
                    'credentials',
                    'limit',
                    'passwords must match',
                ].includes(e.message)
                    ? e.message
                    : 'error',
            );
        } finally {
            setBusy(false);
        }
    }
    async function save(patch, action) {
        const result = await api(
            action === 'grades' ? 'grades' : 'state',
            {
                ...patch,
                ...(action === 'grades' ? {} : { action }),
            },
            user.revision,
        );
        if (action === 'profile' && patch.profile.program !== profile.program) {
            setSelected('');
            setUser({ ...user, ...result, records: [] });
            await refresh();
        } else setUser({ ...user, ...result });
        setNotice('saved');
    }
    const context = {
        user,
        state,
        study,
        profile,
        data: data && { ...data, programs: localizedPrograms(data.programs, lang) },
        program,
        courses,
        eligible,
        grade,
        schedule,
        setSelected,
        t,
        lang,
        setLang,
        run,
        save,
        update: save,
        refresh,
        busy,
        menu,
        setMenu,
        page,
        pages,
        setNotice,
        reload: () => setRevision((r) => r + 1),
    };
    return (
        <Context.Provider value={context}>
            <div className={user ? 'has-session' : ''}>
                <Navbar />
                <div className="app-shell">
                    {user && <Sidebar />}
                    {!user && offline && (
                        <div className="links">
                            <a href="#/courses">{t('courses')}</a>
                            <a href="#/resources">{t('resources')}</a>
                        </div>
                    )}
                    <div className="app-workspace">
                        <main id="view" data-route={page}>
                            {(offline || data?.cached) && <p role="alert">{t('offline')}</p>}
                            {notice && (
                                <p className="notice" role="status">
                                    {t(notice)}{' '}
                                    {notice === 'error' && (
                                        <button onClick={() => location.reload()}>
                                            {t('retry')}
                                        </button>
                                    )}
                                </p>
                            )}
                            {busy && <p role="status">{t('loading')}</p>}
                            {user === undefined || !data || data.bundle.programId !== program ? (
                                <p>{t('loading')}</p>
                            ) : (
                                Object.entries(pages).map(([key, Screen]) => (
                                    <div key={key} hidden={page !== key}>
                                        {(page === key ||
                                            (user &&
                                                ['chat', 'schedule', 'grades'].includes(key))) && (
                                            <Screen key={(user?.username || '') + ':' + program} />
                                        )}
                                    </div>
                                ))
                            )}
                        </main>
                        <footer className="site-footer">{t('unofficial')}</footer>
                    </div>
                </div>
            </div>
        </Context.Provider>
    );
}
export default App;
