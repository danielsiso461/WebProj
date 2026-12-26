import { useContext, useState } from 'react';
import { Context } from '../../Context.js';
import AcademicFields from './AcademicFields';
import AcademicProgress from './AcademicProgress';
function UserProfile() {
    const { profile, t, save, run, user } = useContext(Context);
    const [draft, setDraft] = useState(profile);
    return (
        <>
            <h1>
                {t('profile')} · {user.username} · {user.student}
            </h1>
            <form
                className="ui-surface fields"
                onSubmit={(e) => {
                    e.preventDefault();
                    run(() => save({ profile: draft }, 'profile'));
                }}
            >
                <AcademicFields values={draft} change={setDraft} />
                <button>{t('save')}</button>
            </form>
            <AcademicProgress />
        </>
    );
}
export default UserProfile;
