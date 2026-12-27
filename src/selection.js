import { normalize } from '../public/knowledge.js';
export function scheduleCommand(question, courses) {
    const match = normalize(question).match(
        /^(add course|remove course|הוסף קורס|הסר קורס|اضف مساق|أضف مساق|احذف مساق|اضافة مقرر|إضافة مقرر|حذف مقرر) (.+)$/,
    );
    if (!match) return null;
    const course = courses.find((c) =>
        [c.id, c.name, c.original].some((s) => s && normalize(s) === match[2]),
    );
    return { courseId: course?.id, remove: /^(remove|הסר|احذف|حذف)/.test(match[1]) };
}
