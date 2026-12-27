import { useContext } from 'react';
import { Context } from '../../Context.js';
import AnnouncementList from '../Announcements/AnnouncementList';
import RecommendationCards from '../ChatBot/RecommendationCards';
function HomePage() {
    const { profile, user, t, data, pages } = useContext(Context);
    return (
        <>
            <h1>
                {t('welcome')}, {user.username}
            </h1>
            <section className="ui-surface">
                <h2>{data.programs.find((p) => p.id === profile.program)?.name}</h2>
                <p>
                    {t('year')} {profile.year || '—'} · {t('semester')} {profile.semester || '—'} ·{' '}
                    {profile.preferences}
                </p>
                <div className="links">
                    {Object.keys(pages)
                        .slice(1)
                        .map((k) => (
                            <a key={k} href={'#/' + k}>
                                {t(k)}
                            </a>
                        ))}
                </div>
            </section>
            <AnnouncementList />
            <RecommendationCards />
        </>
    );
}
export default HomePage;
