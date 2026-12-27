export const ACADEMIC_INTENTS = [
    'recommendations',
    'prerequisites',
    'comparison',
    'overview',
    'unknown',
];
export const MAX_QUESTION_LENGTH = 480;
const TYPES = ['required', 'elective'];
const RESULTS = ['passed', 'failed'];
const COURSE_CODE = /^\d{5,7}$/;
const FIELDS = ['intent', 'semester', 'credits', 'courseCodes', 'courseType', 'scenario'];
const REDACTED = '[redacted]';

export const INTENT_SCHEMA = {
    type: 'OBJECT',
    properties: {
        intent: { type: 'STRING', format: 'enum', enum: ACADEMIC_INTENTS },
        semester: {
            type: 'STRING',
            format: 'enum',
            enum: [
                'next',
                'current',
                ...Array.from({ length: 12 }, (_, index) => String(index + 1)),
            ],
        },
        credits: { type: 'NUMBER' },
        courseCodes: { type: 'ARRAY', items: { type: 'STRING' }, maxItems: '6' },
        courseType: { type: 'STRING', format: 'enum', enum: TYPES },
        scenario: {
            type: 'OBJECT',
            properties: {
                result: { type: 'STRING', format: 'enum', enum: RESULTS },
                courseCode: { type: 'STRING' },
            },
            required: ['result'],
        },
    },
    required: ['intent'],
};

function isObject(value) {
    return value && typeof value === 'object' && !Array.isArray(value);
}

export function validateInterpretation(value, allowedCodes) {
    const isCode = (code) =>
        typeof code === 'string' && COURSE_CODE.test(code) && allowedCodes.has(code);
    if (!isObject(value) || Object.keys(value).some((key) => !FIELDS.includes(key))) return null;
    const { intent, semester, credits, courseCodes, courseType, scenario } = value;
    if (!ACADEMIC_INTENTS.includes(intent)) return null;
    if (
        semester !== undefined &&
        !['next', 'current'].includes(semester) &&
        !(Number.isInteger(semester) && semester >= 1 && semester <= 12)
    )
        return null;
    if (credits !== undefined && !(Number.isFinite(credits) && credits > 0 && credits <= 60))
        return null;
    if (
        courseCodes !== undefined &&
        (!Array.isArray(courseCodes) || courseCodes.length > 6 || !courseCodes.every(isCode))
    )
        return null;
    if (courseType !== undefined && !TYPES.includes(courseType)) return null;
    if (
        scenario !== undefined &&
        (!isObject(scenario) ||
            Object.keys(scenario).some((key) => key !== 'result' && key !== 'courseCode') ||
            !RESULTS.includes(scenario.result) ||
            (scenario.courseCode !== undefined && !isCode(scenario.courseCode)))
    )
        return null;
    if (intent === 'unknown') return { intent };
    return {
        intent,
        ...(semester !== undefined && { semester }),
        ...(credits !== undefined && { credits }),
        ...(courseCodes?.length && { courseCodes: [...new Set(courseCodes)] }),
        ...(courseType !== undefined && { courseType }),
        ...(scenario !== undefined && { scenario }),
    };
}

export function redactQuestion(question, allowedCodes) {
    const normalized = question
        .normalize('NFKC')
        .replace(/[٠-٩۰-۹]/g, (digit) =>
            String(digit.charCodeAt(0) - (digit < '۰' ? 0x660 : 0x6f0)),
        );
    return normalized
        .replace(/\p{Cf}+/gu, '')
        .replace(/\p{Cc}+/gu, ' ')
        .replace(/(?:https?:\/\/|www\.)[^\s,;]+/giu, REDACTED)
        .replace(/[^\s,;]+@[^\s,;]+/gu, REDACTED)
        .replace(
            /(?:(?:\b(?:my name is|my username is|student id|password|passcode|api[ -]?key|token|phone number)\b)|(?:שמי|שם המשתמש שלי|מספר סטודנט|תעודת זהות|סיסמה|מספר טלפון)|(?:اسمي|اسم المستخدم|رقم الطالب|رقم الهوية|كلمة المرور|رقم الهاتف))[:\s=]+[^,;.!?؟]+/giu,
            REDACTED,
        )
        .replace(/(?:\+?\d[\s.()-]?){8,}\d/gu, REDACTED)
        .replace(/\b\d{5,}\b/g, (digits) => (allowedCodes.has(digits) ? digits : REDACTED))
        .replace(/\b[A-Za-z\d_-]{25,}\b/g, REDACTED)
        .trim()
        .slice(0, MAX_QUESTION_LENGTH);
}

export function isIntentCode(code) {
    return typeof code === 'string' && COURSE_CODE.test(code);
}
