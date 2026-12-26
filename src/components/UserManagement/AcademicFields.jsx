import { useContext } from 'react';
import { Context } from '../../Context.js';
import Fields from '../Fields';
function AcademicFields({ values, change }) {
    const { data } = useContext(Context);
    return (
        <Fields
            values={values}
            change={change}
            fields={{
                name: { required: true, maxLength: 100 },
                program: {
                    options: Object.fromEntries(
                        data.programs.map((p) => [p.id, p.degreeLevel + ' · ' + p.name]),
                    ),
                },
                year: { options: { 1: 1, 2: 2, 3: 3, 4: 4 } },
                semester: { options: { 1: 1, 2: 2 } },
                preferences: { maxLength: 500 },
                limit: { label: 'credit limit', type: 'number', min: 0.5, max: 60, step: 0.5 },
            }}
        />
    );
}
export default AcademicFields;
