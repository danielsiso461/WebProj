import { useContext, useState } from 'react';
import { Context } from '../../Context.js';
import { api } from '../../DataAccess/APIClient';
function AnswerFeedback({ target, whole = false }) {
    const { t, user, run, refresh, setNotice } = useContext(Context);
    const stored = user.feedback.find((r) => r.target === target);
    const [comment, setComment] = useState(stored?.comment || '');
    function rate(score) {
        run(async () => {
            await api('feedback', { target, comment, score });
            await refresh();
            setNotice('saved');
        });
    }
    return (
        <details>
            <summary>
                {t(whole ? 'rating' : 'feedback')} {stored?.score}
            </summary>
            <input
                aria-label={t('comment')}
                maxLength={1000}
                placeholder={t('comment')}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
            />
            <div className="links">
                {(whole ? [1, 2, 3, 4, 5] : [1, -1]).map((score) => (
                    <button
                        key={score}
                        aria-pressed={stored?.score === score}
                        onClick={() => rate(score)}
                    >
                        {whole ? score + ' ★' : score === 1 ? '👍' : '👎'}
                    </button>
                ))}
            </div>
        </details>
    );
}
export default AnswerFeedback;
