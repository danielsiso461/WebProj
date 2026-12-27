import { useContext, useEffect, useRef, useState } from 'react';
import { Context } from '../../Context.js';
function AnalyticsCharts({ title, values }) {
    const { t, lang } = useContext(Context);
    const canvas = useRef(null);
    const [url, setUrl] = useState('');
    const rows = Object.entries(values);
    useEffect(() => {
        const ctx = canvas.current.getContext('2d');
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, 560, canvas.current.height);
        ctx.font = '18px Arial';
        ctx.fillStyle = '#1e3a5f';
        ctx.fillText(t(title), 24, 32);
        const max = Math.max(1, ...Object.values(values));
        if (!rows.length) ctx.fillText(t('empty'), 24, 80);
        rows.forEach(([key, value], i) => {
            const y = 58 + i * 36;
            ctx.fillStyle = '#1e40af';
            ctx.fillRect(226, y, (value / max) * 260, 18);
            ctx.fillStyle = '#183451';
            ctx.fillText(t(key), 24, y + 16, 190);
            ctx.fillText(String(value), 498, y + 16);
        });
        setUrl(canvas.current.toDataURL());
    }, [values, lang]);
    return (
        <article className="ui-surface" dir="ltr">
            <canvas
                width={560}
                height={Math.max(120, rows.length * 36 + 72)}
                ref={canvas}
                aria-label={t(title) + ' ' + JSON.stringify(values)}
            />
            <a download={title + '.png'} href={url || undefined}>
                PNG ↓
            </a>
        </article>
    );
}
export default AnalyticsCharts;
