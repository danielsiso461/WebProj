import { useContext } from 'react';
import { Context } from '../../Context.js';
function ChatHistory({ chats, select }) {
    const { t } = useContext(Context);
    return (
        <aside className="chat-options">
            <h2>{t('history')}</h2>
            {chats.map((c) => (
                <button key={c.id} onClick={() => select(c.id)}>
                    {c.messages[0].question.slice(0, 60)}
                </button>
            ))}
        </aside>
    );
}
export default ChatHistory;
