window.SWBOT = window.SWBOT || {};

// Official curriculum snapshots are provided by catalog-data.js. Groups below are for timetable demonstrations.
(function () {
  const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי'];
  const NO_LECTURER = 'טרם פורסם';

  const ANNOUNCEMENTS = [
    { id: 'a1', title: 'נפתחה הרשמה לקורסי סמסטר א׳', category: 'הרשמה', date: '2026-08-20', body: 'ההרשמה לקורסים תתבצע דרך מערכת המידע של המכללה. מומלץ לתכנן את מערכת השעות מראש.' },
    { id: 'a2', title: 'שינוי מועד הבחינה במבוא למדעי המחשב', category: 'מבחנים', date: '2026-08-25', body: 'מועד הבחינה הוזז לשבוע הבא בשעה 09:00. פרטים נוספים יופיעו באתר הקורס.' },
    { id: 'a3', title: 'סדנת הכנה לפרויקט המסכם', category: 'אקדמי', date: '2026-09-02', body: 'סדנה פתוחה לסטודנטים בשנה השלישית. נושאים: בחירת נושא, הגשת הצעה ולוחות זמנים.' },
    { id: 'a4', title: 'ערב קריירה להנדסת תוכנה', category: 'קריירה', date: '2026-09-10', body: 'חברות הייטק יציגו הזדמנויות התמחות ועבודה לבוגרי התוכנית.' },
  ];

  const FAQ = [
    { id: 'faq1', q: 'מתי מועד ההרשמה לקורסים?', a: 'ההרשמה לקורסים של הסמסטר הבא נפתחת לפי לוח השנה האקדמי, בדרך כלל כחודש לפני תחילת הסמסטר.' },
    { id: 'faq2', q: 'כמה נקודות זכות צריך לסיים את התואר?', a: 'לתואר בהנדסת תוכנה נדרשות כמות נקודות הזכות המפורטת בשנתון. בדוק את הדרישות המעודכנות במזכירות.' },
    { id: 'faq3', q: 'מה ההבדל בין קורס חובה לקורס בחירה?', a: 'קורסי חובה נדרשים לכל הסטודנטים בתוכנית. קורסי בחירה נבחרים לפי העדפה, בתנאי שמתקיימים הקדמים.' },
    { id: 'faq4', q: 'איך מחשבים את הממוצע המשוקלל?', a: 'הממוצע המשוקלל הוא סכום הציון כפול נקודות הזכות של כל קורס, חלקי סך נקודות הזכות.' },
    { id: 'faq5', q: 'איפה מוגשים בקשות לדחיית מבחן?', a: 'בקשות לדחיית מבחן מוגשות בטופס הייעודי במזכירות התוכנית, בתוך שבוע ממועד המבחן.' },
  ];

  const FORMS = [
    { id: 'form1', title: 'טופס בקשה לדחיית מבחן', desc: 'לבקשת מועד מבחן חלופי מסיבות מוצדקות.' },
    { id: 'form2', title: 'טופס שינוי מסלול לימודים', desc: 'למעבר בין מסלולים או תוכניות לימודים.' },
    { id: 'form3', title: 'טופס אישור לימודים', desc: 'אישור סטטוס לימודים לצורך מלגה או עבודה.' },
    { id: 'form4', title: 'טופס ביטול קורס', desc: 'ביטול הרשמה לקורס בתוך המועד שנקבע.' },
  ];

  function seeded(seed) {
    let s = seed >>> 0 || 1;
    return (n) => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s % n;
    };
  }

  function hashCode(str) {
    let h = 7;
    for (const ch of str) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
    return h;
  }

  function makeGroups(course) {
    const rnd = seeded(hashCode(course.code));
    const slots = [
      ['lecture', 'הרצאה', course.lecture],
      ['tutorial', 'תרגול', course.tutorial],
      ['lab', 'מעבדה', course.lab],
    ].filter((s) => s[2] > 0);
    if (!slots.length) return [];
    const count = rnd(2) + 1;
    const groups = [];
    for (let i = 0; i < count; i++) {
      const base = rnd(5);
      const meetings = slots.map(([key, label, hours], k) => {
        const len = Math.min(hours, key === 'lecture' ? 3 : 2);
        const start = 8 + rnd(13 - len);
        return { typeId: key, type: label, day: (base + k * 2) % 5, start, end: start + len };
      });
      const lecturer = course.lecturers.length ? course.lecturers[i % course.lecturers.length] : NO_LECTURER;
      groups.push({ id: String(i + 1), lecturer, missingLecturer: !course.lecturers.length, meetings, verificationStatus: 'demonstration' });
    }
    return groups;
  }

  SWBOT.api = {
    DAYS,
    courses() {
      return SWBOT.CATALOG;
    },
    course(code) {
      return SWBOT.CATALOG.find((c) => c.code === code) || null;
    },
    academicPrograms() {
      return SWBOT.ACADEMIC_PROGRAMS;
    },
    catalogCoverage() {
      const courses = SWBOT.api.courses();
      return SWBOT.api.academicPrograms().map((program) => {
        const records = courses.flatMap(({ curricula }) => curricula.filter((record) =>
          record.department === program.department && record.academicYear === program.academicYear));
        const verified = records.filter(({ verificationStatus }) => verificationStatus === 'verified-official').length;
        const cached = records.filter(({ verificationStatus }) => verificationStatus === 'cached-official').length;
        return {
          ...program,
          count: records.length,
          verified,
          cached,
          unverified: records.length - verified - cached,
          missingCredits: records.filter(({ credits }) => !Number.isFinite(credits)).length,
          unverifiedAvailability: records.filter(({ availability }) => availability === 'unverified' || !availability).length,
        };
      });
    },
    curriculum(code, department, academicYear) {
      return SWBOT.api.course(code)?.curricula.find((record) =>
        (!department || record.department === department) &&
        (!academicYear || record.academicYear === academicYear)) || null;
    },
    timetableObservation(code, department, academicYear) {
      const snapshot = SWBOT.TIMETABLE_OBSERVATION;
      if (snapshot.department !== department || snapshot.academicYear !== academicYear) return null;
      const sections = snapshot.sections.filter((section) => section.courseCode === code);
      return sections.length ? { ...snapshot, sections } : null;
    },
    groups(code, department, academicYear) {
      const course = SWBOT.api.course(code);
      const curriculum = SWBOT.api.curriculum(code, department, academicYear);
      return course && curriculum ? makeGroups({ ...course, ...curriculum }) : [];
    },
    async catalogRefreshAvailable() {
      try {
        const response = await fetch('/api/admin/catalog-refresh', { signal: AbortSignal.timeout(5000) });
        return response.ok && (await response.json()).webAvailable === true;
      } catch {
        return false;
      }
    },
    async refreshCatalog(department, password) {
      try {
        const response = await fetch('/api/admin/catalog-refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ department, password }),
          signal: AbortSignal.timeout(department === 'all' ? 100_000 : 55_000),
        });
        const snapshot = await response.json();
        if (!response.ok) return { error: snapshot.error };
        if (!snapshot.catalog?.length || !snapshot.programs?.length ||
            snapshot.department !== department || !snapshot.retrievedAt) return { error: 'refresh' };
        SWBOT.CATALOG = snapshot.catalog;
        SWBOT.ACADEMIC_PROGRAMS = snapshot.programs;
        return { count: snapshot.count, retrievedAt: snapshot.retrievedAt };
      } catch {
        return { error: 'refresh' };
      }
    },
    async aiStatus({ details = false } = {}) {
      try {
        const response = await fetch('/api/ai/status', { signal: AbortSignal.timeout(3000) });
        if (response.ok) {
          const status = await response.json();
          if (['unconfigured', 'untested', 'connected', 'unavailable'].includes(status.state)) {
            return details ? status : status.state;
          }
        }
      } catch { /* The local assistant remains available. */ }
      return details ? { state: 'offline', fallback: true } : 'offline';
    },
    async aiInterpretation({ language, department, question, context }) {
      try {
        const response = await fetch('/api/ai/intent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ language, department, question, context, consent: true }),
          signal: AbortSignal.timeout(10000),
        });
        return response.ok ? await response.json() : null;
      } catch {
        return null;
      }
    },
    async aiExplanation({ language, intent, department, courseCodes }) {
      try {
        const response = await fetch('/api/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ language, intent, department, courseCodes }),
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) return null;
        const result = await response.json();
        return typeof result.answer === 'string' && Array.isArray(result.sources) ? result : null;
      } catch {
        return null;
      }
    },
    announcements() {
      return ANNOUNCEMENTS;
    },
    faq() {
      return FAQ;
    },
    forms() {
      return FORMS;
    },
  };
})();
