import { useContext, useState } from 'react';
import { Context } from '../../Context.js';
import AcademicFields from './AcademicFields';
import Fields from '../Fields';
import { api } from '../../DataAccess/APIClient';
function Register() {
    const { t, run, refresh, busy } = useContext(Context);
    const [form, setForm] = useState({});
    const [profile, setProfile] = useState({
        program: 'bsc-software',
        year: 1,
        semester: 1,
        preferences: '',
    });
    async function register() {
        if (form.confirm !== form.password) throw Error('passwords must match');
        await api('register', { ...form, profile });
        await refresh();
        location.hash = '/home';
    }
    const password = {
        type: 'password',
        required: true,
        minLength: 8,
        maxLength: 128,
        autoComplete: 'new-password',
        placeholder: t('8+ characters'),
    };
    return (
        <form
            className="ui-surface grid gap-4 max-w-xl mx-auto"
            onSubmit={(e) => {
                e.preventDefault();
                run(register);
            }}
        >
            <h1>{t('register')}</h1>
            <Fields
                values={form}
                change={setForm}
                fields={{
                    username: {
                        required: true,
                        minLength: 3,
                        maxLength: 64,
                        autoComplete: 'username',
                    },
                    student: { label: 'student ID', required: true, pattern: '[0-9]{5,12}' },
                    password,
                    confirm: { ...password, label: 'confirm password' },
                }}
            />
            <AcademicFields values={profile} change={setProfile} />
            <button disabled={busy}>{t('register')}</button>
            <a href="#/login">{t('login')}</a>
        </form>
    );
}
export default Register;
