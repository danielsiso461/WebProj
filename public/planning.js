const official = value => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && ['w3.braude.ac.il', 'info.braude.ac.il', 'braude.ac.il'].includes(url.hostname);
  } catch { return false; }
};
export function validatePlanningConfig(config) {
  if (config?.schemaVersion !== 1 || config.timezone !== 'Asia/Jerusalem' || !Array.isArray(config.windows)) throw Error('הגדרת חלונות ההכנה אינה תקינה');
  const keys = new Set();
  for (const w of config.windows) {
    const key = [w.programId, w.entryYear, w.academicYear, w.semester].join('/');
    const times = [w.planningOpensAt, w.planningClosesAt, w.registrationOpensAt, w.verifiedAt];
    if (!/^[a-z0-9-]+$/.test(w.programId) || !/^\d{4}-\d{4}$/.test(w.entryYear) || !/^\d{4}-\d{4}$/.test(w.academicYear) || ![1, 2].includes(w.semester) || keys.has(key) || w.status !== 'verified' || !official(w.sourceUrl) || times.some(t => typeof t !== 'string' || !/(Z|[+-]\d{2}:\d{2})$/.test(t) || !Number.isFinite(Date.parse(t)))) throw Error('לחלון ההכנה חסרים מקור, זהות או מועדים מאומתים עם אזור זמן');
    if (!(Date.parse(w.verifiedAt) <= Date.parse(w.registrationOpensAt) && Date.parse(w.planningOpensAt) < Date.parse(w.planningClosesAt) && Date.parse(w.planningClosesAt) <= Date.parse(w.registrationOpensAt))) throw Error('חלון ההכנה חייב להסתיים עד פתיחת הרישום');
    keys.add(key);
  }
  return config;
}
export function planningAvailability(data, options, config, now = new Date()) {
  // A supplied demo remains a distinct exercise; it never opens actual registration planning.
  if (data?.timetable?.status === 'demonstration') return { enabled: true, mode: 'demonstration', reason: 'מצב הדגמה בלבד — אינו תכנון לרישום אמיתי.' };
  validatePlanningConfig(config);
  const window = config.windows.find(w => w.programId === data?.programId && w.entryYear === data?.curriculumYear && w.academicYear === options.academicYear && w.semester === options.semester);
  const instant = new Date(now).getTime();
  if (!Number.isFinite(instant)) throw Error('מועד בדיקת זמינות לא תקין');
  if (!window || Date.parse(window.verifiedAt)>instant) return { enabled: false, mode: 'information', reason: 'אין עדיין מועד רישום מאומת לתואר ולסמסטר שנבחרו. אפשר להמשיך לחפש מידע ולעיין בקורסים כל השנה.' };
  const label = new Intl.DateTimeFormat('he-IL', { timeZone: 'Asia/Jerusalem', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(window.registrationOpensAt));
  if (instant < Date.parse(window.planningOpensAt)) return { enabled: false, mode: 'information', window, reason: 'חלון ההכנה טרם נפתח. פתיחת הרישום המתועדת: ' + label };
  if (instant >= Date.parse(window.planningClosesAt)) return { enabled: false, mode: 'information', window, reason: 'חלון ההכנה הסתיים. פתיחת הרישום המתועדת: ' + label + '. החיפוש והמידע נשארים זמינים.' };
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jerusalem' }).format(new Date(instant));
  const t = data?.timetable;
  if (t?.status !== 'verified' || t.semester !== options.semester || t.academicYear !== options.academicYear || !t.validFrom || !t.validUntil || date < t.validFrom || date > t.validUntil || !data.courses.some(c => c.groups.length)) return { enabled: false, mode: 'information', window, reason: 'חלון ההכנה הגיע, אך עדיין חסרות קבוצות רישום מלאות ושעות מאומתות ובתוקף לסמסטר. יתר הכלים זמינים.' };
  return { enabled: true, mode: 'planning', window, reason: 'חלון ההכנה פעיל לקראת הרישום ב־' + label + '. יש לבדוק את התוצאה מול המכללה.' };
}
