import { useContext } from 'react';
import { Context } from '../Context.js';
import logo from '../../assets/sw-bot-logo.svg';
import LanguageSelector from './Localization/LanguageSelector';
import { api } from '../DataAccess/APIClient';
function Navbar() {
    const { user, t, menu, setMenu, run, refresh, setSelected } = useContext(Context);
    return (
        <header className="site-header">
            <div className="site-header-inner">
                <a className="site-brand" href="#/home">
                    <img className="brand-mark" width="38" src={logo} alt="" />
                    <strong dir="ltr">SW-BOT</strong>
                </a>
                <div className="header-actions">
                    <LanguageSelector />
                    {user && (
                        <>
                            <button
                                onClick={() =>
                                    run(async () => {
                                        await api('logout', {});
                                        setSelected('');
                                        await refresh();
                                        location.hash = '/login';
                                    })
                                }
                            >
                                {t('logout')}
                            </button>
                            <button
                                className="nav-toggle"
                                aria-label={t('menu')}
                                aria-expanded={menu}
                                onClick={() => setMenu(!menu)}
                            >
                                <span />
                            </button>
                        </>
                    )}
                </div>
            </div>
        </header>
    );
}
export default Navbar;
