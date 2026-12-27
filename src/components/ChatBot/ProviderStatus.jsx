import { useContext, useEffect, useState } from 'react';
import { Context } from '../../Context';
import { api } from '../../DataAccess/APIClient';
function ProviderStatus({ value, change }) {
    const { t, user, busy } = useContext(Context);
    const [status, setStatus] = useState(null);
    useEffect(() => {
        let current = true;
        if (!busy)
            api('ai/status')
                .then((s) => {
                    if (current) setStatus(s);
                })
                .catch(() => {
                    if (current) setStatus({ state: 'unavailable' });
                });
        return () => {
            current = false;
        };
    }, [busy]);
    const disabled = !status || status.state === 'unconfigured';
    return (
        <div>
            <label>
                <input
                    type="checkbox"
                    disabled={disabled}
                    checked={value && !disabled}
                    onChange={(e) => change(e.target.checked)}
                />{' '}
                Gemini · {t(status?.state || 'loading')}
            </label>
            {user.role === 'Admin' && status && (
                <details>
                    <summary>{t('status')}</summary>
                    <p>
                        {status.model} · {status.lastSuccess || '—'} · {status.lastError?.code}{' '}
                        {status.lastError?.httpStatus}
                    </p>
                </details>
            )}
        </div>
    );
}
export default ProviderStatus;
