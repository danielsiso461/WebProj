import { useContext, useState } from 'react';
import { Context } from '../../Context.js';
import Fields from '../Fields';
import logo from '../../../assets/sw-bot-logo.svg';
import { api } from '../../DataAccess/APIClient';
function Login() {
    const { t, run, refresh, busy } = useContext(Context);
    const [form, setForm] = useState({});
    const [show, setShow] = useState(false);
    async function login() {
        await api('login', form);
        const session = await refresh();
        location.hash = session.role === 'Admin' ? '/admin' : '/home';
    }
    return (
        <div className="student-signin">
            <aside className="student-signin__context">
                <div className="student-signin__identity">
                    <img className="student-auth-logo" width="56" src={logo} alt="" />
                    <p className="student-signin__college">{t('college')}</p>
                </div>
                <p className="student-signin__welcome">{t('welcome')}</p>
                <p className="student-signin__description">{t('intro')}</p>
                <div className="student-signin__illustration" aria-hidden="true">
                    <div className="student-signin__calendar">
                        <span />
                        <span />
                        <span />
                    </div>
                    <div className="student-signin__notes">
                        <span />
                        <span />
                        <span />
                    </div>
                </div>
            </aside>
            <div className="student-signin__main">
                <h1>{t('login')} · SW-BOT</h1>
                <form
                    className="student-fields"
                    onSubmit={(e) => {
                        e.preventDefault();
                        run(login);
                    }}
                >
                    <Fields
                        values={form}
                        change={setForm}
                        fields={{
                            username: {
                                label: 'username or ID',
                                autoComplete: 'username',
                                required: true,
                            },
                            password: {
                                type: show ? 'text' : 'password',
                                autoComplete: 'current-password',
                                required: true,
                            },
                        }}
                    />
                    <button
                        type="button"
                        className="student-text-button"
                        onClick={() => setShow(!show)}
                    >
                        {t(show ? 'hide' : 'show')}
                    </button>
                    <button disabled={busy} className="ui-button ui-button-primary">
                        {t('login')}
                    </button>
                    <a href="#/register">{t('register')}</a>
                </form>
            </div>
        </div>
    );
}
export default Login;
