import { useContext } from 'react';
import { Context } from '../Context.js';
function Fields({ values, change, fields }) {
    const { t } = useContext(Context);
    return (
        <>
            {Object.entries(fields).map(([name, field]) => {
                const { label = name, options, ...props } = field;
                const bindings = {
                    name,
                    value: values[name] ?? '',
                    onChange: (e) =>
                        change({
                            ...values,
                            [name]:
                                typeof values[name] === 'number'
                                    ? Number(e.target.value)
                                    : e.target.value,
                        }),
                    className: 'ui-input',
                    ...props,
                };
                return (
                    <label className="student-field" key={name}>
                        {t(label)}
                        {options ? (
                            <select {...bindings}>
                                {Object.entries(options).map(([value, title]) => (
                                    <option key={value} value={value}>
                                        {title}
                                    </option>
                                ))}
                            </select>
                        ) : (
                            <input {...bindings} />
                        )}
                    </label>
                );
            })}
        </>
    );
}
export default Fields;
