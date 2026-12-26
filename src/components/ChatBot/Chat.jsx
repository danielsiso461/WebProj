import { useContext, useEffect, useRef, useState } from 'react';
import { Context } from '../../Context.js';
import { answer } from '../../chat';
import ChatHistory from './ChatHistory';
import AnswerFeedback from './AnswerFeedback';
import ConversationFeedback from './ConversationFeedback';
import RecommendationCards from './RecommendationCards';
function Chat() {
    const ctx = useContext(Context);
    const [id, setId] = useState(null);
    const [question, setQuestion] = useState('');
    const [gemini, setGemini] = useState(false);
    const [live, setLive] = useState(false);
    const transcript = useRef(null);
    const { state, t, program, save, run, busy, page } = ctx;
    const chats = state.chats.filter((c) => c.program === program);
    const chat = chats.find((c) => c.id === id);
    useEffect(() => {
        if (page === 'chat') transcript.current.scrollTop = transcript.current.scrollHeight;
    }, [chat, page]);
    async function submit() {
        const message = await answer(question.trim(), chat?.messages.at(-1), ctx, gemini, live);
        const next = {
            program,
            id: chat?.id || crypto.randomUUID(),
            messages: [...(chat?.messages || []), message],
        };
        await save({ chats: [next, ...state.chats.filter((c) => c.id !== next.id)] }, 'chat');
        setId(next.id);
        setQuestion('');
    }
    return (
        <>
            <h1>{t('chat')}</h1>
            <div className="chat-layout">
                <section className="chat-thread">
                    <div className="chat-thread-heading">
                        <button onClick={() => setId(null)}>{t('new')}</button>
                        {chat && <ConversationFeedback key={chat.id} target={chat.id} />}
                    </div>
                    <div ref={transcript} className="chat-transcript" role="log">
                        {!chat && <RecommendationCards />}
                        {chat?.messages.map((m) => (
                            <article key={m.id}>
                                <strong>{m.question}</strong>
                                <p className="whitespace-pre-line">{m.text}</p>
                                <small>{t(m.mode)}</small>
                                <div className="links">
                                    {m.sources.map((s, i) => (
                                        <a
                                            key={s.url + i}
                                            href={s.url}
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            {s.title || t('source')}
                                        </a>
                                    ))}
                                </div>
                                <AnswerFeedback target={m.id} />
                            </article>
                        ))}
                    </div>
                    <div className="chat-composer">
                        <form
                            className="chat-composer-form"
                            onSubmit={(e) => {
                                e.preventDefault();
                                run(submit);
                            }}
                        >
                            <input
                                aria-label={t('question')}
                                required
                                maxLength={480}
                                placeholder={t('question')}
                                value={question}
                                onChange={(e) => setQuestion(e.target.value)}
                            />
                            <button disabled={busy || !question.trim()}>{t('send')}</button>
                        </form>
                        <p>{t('private notice')}</p>
                        <label>
                            <input
                                type="checkbox"
                                checked={gemini}
                                onChange={(e) => setGemini(e.target.checked)}
                            />{' '}
                            Gemini
                        </label>{' '}
                        <label>
                            <input
                                type="checkbox"
                                checked={live}
                                onChange={(e) => setLive(e.target.checked)}
                            />{' '}
                            {t('official search')}
                        </label>
                    </div>
                </section>
                <ChatHistory chats={chats} select={setId} />
            </div>
        </>
    );
}
export default Chat;
