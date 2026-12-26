import { useContext } from 'react';
import { Context } from '../../Context.js';
import Fields from '../Fields';
function AcademicFields({ values, change }) {
    const { data, t } = useContext(Context);
    return (
        <Fields
            values={values}
            change={(v) =>
                change({ ...v, year: v.program === 'bsc3-software' && v.year === 4 ? 0 : v.year })
            }
            fields={{
                entryYear: { label: 'entry year', options: { '2026-2027': '2026–2027' } },
                program: {
                    required: true,
                    options: {
                        ...(!values.program ? { '': t('select') } : {}),
                        ...Object.fromEntries(
                            data.programs.map((p) => [p.id, p.degreeLevel + ' · ' + p.name]),
                        ),
                    },
                },
                year: {
                    options: {
                        0: '—',
                        1: 1,
                        2: 2,
                        3: 3,
                        ...(values.program === 'bsc3-software' ? {} : { 4: 4 }),
                    },
                },
                semester: { options: { 0: '—', 1: 1, 2: 2 } },
                preferences: { maxLength: 500 },
                limit: { label: 'personal target', type: 'number', min: 0.5, max: 60, step: 0.5 },
            }}
        />
    );
}
export default AcademicFields;
