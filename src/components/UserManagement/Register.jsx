import { useContext, useState } from 'react';
import { Context } from '../../Context.js';

import Fields from '../Fields';
import { api } from '../../DataAccess/APIClient';
function Register() {
    const { t, run, refresh, busy, data } = useContext(Context);
    const [form, setForm] = useState({ program: 'bsc-software' });
    async function register() {
        if (form.confirm !== form.password) throw Error('passwords must match');
        await api('register', {
            username: form.username,
            password: form.password,
            program: form.program,
        });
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
                    program: {
                        options: Object.fromEntries(data.programs.map((p) => [p.id, p.name])),
                    },
                    password,
                    confirm: { ...password, label: 'confirm password' },
                }}
            />

            <button disabled={busy}>{t('register')}</button>
            <a href="#/login">{t('login')}</a>
        </form>
    );
}
export default Register;
