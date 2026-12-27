import { useContext } from 'react';
import { Context } from '../../Context.js';
function AnnouncementItem({ item }) {
    const { lang } = useContext(Context);
    return (
        <details>
            <summary>
                {item.title} {item.date && new Date(item.date).toLocaleString(lang)}
            </summary>
            <p>{item.text}</p>
        </details>
    );
}
export default AnnouncementItem;
