import { useContext } from 'react';
import { Context } from '../Context.js';
function Sidebar() {
    const { pages, page, menu, t, user, setMenu } = useContext(Context);
    return (
        <aside className={'app-sidebar ' + (menu ? 'is-open' : '')}>
            <nav>
                <div className="nav-group">
                    <p>{user.username}</p>
                    {Object.keys(pages).map((key) => (
                        <a
                            key={key}
                            className="app-nav-link"
                            aria-current={key === page ? 'page' : undefined}
                            href={'#/' + key}
                            onClick={() => setMenu(false)}
                        >
                            {t(key)}
                        </a>
                    ))}
                </div>
            </nav>
        </aside>
    );
}
export default Sidebar;
