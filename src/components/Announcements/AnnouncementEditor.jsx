import { useContext, useState } from 'react';
import { Context } from '../../Context.js';
import Fields from '../Fields';
function AnnouncementEditor({ initial, save, cancel }) {
    const { t, data, run } = useContext(Context);
    const [form, setForm] = useState(initial);
    const [file, setFile] = useState(null);
    const announcement = form.kind === 'announcement';
    async function submit() {
        const record = { ...form, date: form.date ? new Date(form.date).toISOString() : '' };
        if (form.kind === 'document' && file) {
            if (file.size > 2000000) throw Error('invalid');
            record.file = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });
        }
        await save(record);
    }
    return (
        <form
            className="grid gap-3 my-4"
            onSubmit={(e) => {
                e.preventDefault();
                run(submit);
            }}
        >
            {!announcement && (
                <select
                    aria-label={t('resources')}
                    value={form.kind}
                    onChange={(e) => {
                        setForm({ ...form, kind: e.target.value, file: undefined, url: '' });
                        setFile(null);
                    }}
                >
                    {['faq', 'form', 'document'].map((k) => (
                        <option key={k} value={k}>
                            {t(k)}
                        </option>
                    ))}
                </select>
            )}
            <Fields
                values={form}
                change={setForm}
                fields={{
                    title: { required: true, maxLength: 180 },
                    program: {
                        options: {
                            '': t('all'),
                            ...Object.fromEntries(data.programs.map((p) => [p.id, p.name])),
                        },
                    },
                }}
            />
            <label>
                {t('text')}
                <textarea
                    required={form.kind === 'faq'}
                    maxLength={5000}
                    value={form.text}
                    onChange={(e) => setForm({ ...form, text: e.target.value })}
                />
            </label>
            {announcement ? (
                <>
                    <label>
                        {t('date')}
                        <input
                            type="datetime-local"
                            value={form.dateLocal || ''}
                            onChange={(e) =>
                                setForm({
                                    ...form,
                                    dateLocal: e.target.value,
                                    date: e.target.value,
                                })
                            }
                        />
                    </label>
                    <label>
                        <input
                            type="checkbox"
                            checked={form.published}
                            onChange={(e) => setForm({ ...form, published: e.target.checked })}
                        />
                        {t('publish')}
                    </label>
                </>
            ) : form.kind === 'document' ? (
                <label>
                    PDF ≤ 2 MB
                    <input
                        key="pdf"
                        type="file"
                        accept="application/pdf"
                        required={!form.file}
                        onChange={(e) => setFile(e.target.files[0])}
                    />
                </label>
            ) : (
                <label>
                    HTTPS
                    <input
                        key="url"
                        type="url"
                        pattern="https://.+"
                        required={form.kind === 'form'}
                        value={form.url || ''}
                        onChange={(e) => setForm({ ...form, url: e.target.value })}
                    />
                </label>
            )}
            <button>{t('save')}</button>
            <button type="button" onClick={cancel}>
                {t('cancel')}
            </button>
        </form>
    );
}
export default AnnouncementEditor;
