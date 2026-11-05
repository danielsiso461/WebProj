import {validateData} from './core.js';
import {checkProgramImport} from './programs.js';
const text = value => typeof value === 'string' && value.trim().length > 0;
const official = value => { try { const u = new URL(value); return u.protocol === 'https:' && ['w3.braude.ac.il', 'braude.ac.il', 'info.braude.ac.il'].includes(u.hostname); } catch { return false; } };
export function validateRegistry(registry) {
  if (registry?.schemaVersion !== 1 || !Array.isArray(registry.programs) || !registry.programs.length) throw Error('רשימת התכניות חסרה או אינה תקינה.');
  const ids = new Set();
  for (const program of registry.programs) {
    if (!program || !text(program.id) || !/^[a-z0-9-]+$/.test(program.id) || ids.has(program.id) || !text(program.name) || !['bsc','msc'].includes(program.degreeLevel) || !official(program.sourceUrl) || !Array.isArray(program.entryYears)) throw Error('רשומת תכנית אינה תקינה או מזהה התכנית כפול.');
    ids.add(program.id); const years = new Set();
    for (const entry of program.entryYears) {
      if (!entry || !/^\d{4}-\d{4}$/.test(entry.year) || years.has(entry.year)) throw Error('רשימת שנות הכניסה אינה תקינה.');
      years.add(entry.year);
    }
  }
  return registry;
}
export function validateKnowledge(knowledge) {
  if (knowledge?.schemaVersion !== 1 || !Array.isArray(knowledge.categories)) throw Error('מבנה מאגר הידע אינו תקין.');
  const ids = new Set();
  for (const category of knowledge.categories) {
    if (!category || !text(category.id) || !text(category.title) || !Array.isArray(category.subcategories)) throw Error('קטגוריית ידע אינה תקינה.');
    for (const sub of category.subcategories) {
      if (!sub || !text(sub.id) || !text(sub.title) || !Array.isArray(sub.entries)) throw Error('תת־קטגוריית ידע אינה תקינה.');
      for (const entry of sub.entries) {
        if (!entry || !text(entry.id) || ids.has(entry.id) || !text(entry.question) || !text(entry.answer) || !Array.isArray(entry.keywords) || entry.keywords.some(k=>!text(k)) || !(entry.academicYear === null || /^\d{4}-\d{4}$/.test(entry.academicYear)) || typeof entry.retrievedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(entry.retrievedAt) || !Array.isArray(entry.sourceIds) || !entry.sourceIds.length || entry.sourceIds.some(id=>!text(id))) throw Error('רשומת ידע אינה תקינה או כפולה.');
        ids.add(entry.id);
      }
    }
  }
  return knowledge;
}
export function validateSources(sources) {
  if (!Array.isArray(sources)) throw Error('רשימת המקורות אינה תקינה.');
  const ids = new Set();
  for (const source of sources) {
    if (!source || !text(source.id) || ids.has(source.id) || !text(source.title) || !official(source.url)) throw Error('מקור חסר או קישור מקור לא תקין.');
    ids.add(source.id);
  }
  return sources;
}
export function validateObserved(observed) {
  if (!observed || !Array.isArray(observed.sections)) throw Error('נתוני המפגשים אינם תקינים.');
  if (observed.sections.length && !official(observed.sourceUrl)) throw Error('חסר מקור רשמי למפגשים.');
  const clock = t => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  for (const section of observed.sections) {
    if (!section || !text(section.courseId) || !text(section.courseName) || !text(section.sectionId) || !text(section.type) || ![1,2].includes(section.semester) || !Array.isArray(section.meetings) || !section.meetings.length) throw Error('רשומת מפגש חסרה.');
    for (const m of section.meetings) if (!Number.isInteger(m.day) || m.day<0 || m.day>5 || !clock(m.start) || !clock(m.end) || m.start>=m.end) throw Error('שעות מפגש אינן תקינות.');
  }
  return observed;
}
export function validateProgramBundle(bundle, programId, year) {
  if (bundle?.schemaVersion !== 1 || bundle.programId !== programId || bundle.entryYear !== year) throw Error('אי התאמה בזהות התכנית או בשנת הכניסה.');
  let academic;
  try { academic = checkProgramImport(validateData(bundle.academic), programId, year); }
  catch { throw Error('נתוני הקורסים חסרים, אינם תקינים או אינם תואמים לתואר ולשנתון שנבחרו.'); }
  const warnings = [...(Array.isArray(bundle.warnings) ? bundle.warnings : [])];
  let knowledge = bundle.knowledge, observed = bundle.observed;
  try {
    validateKnowledge(knowledge);
    if (knowledge.programId !== programId || knowledge.entryYear !== year) throw Error('מאגר הידע אינו שייך לבחירה.');
  } catch { knowledge = {schemaVersion:1,programId,entryYear:year,categories:[]}; warnings.push('הידע הייחודי לתכנית לא נטען; המידע הכללי עדיין זמין.'); }
  try {
    validateObserved(observed);
    if (observed.programId !== programId || (observed.entryYear !== undefined && observed.entryYear !== year)) throw Error('המפגשים שייכים לתכנית או לשנה אחרת.');
  } catch { observed = {sections:[],notice:'לא ניתן לטעון נתוני מפגשים מאומתים לבחירה זו.'}; warnings.push('נתוני המפגשים לא נטענו; לא מוצגות שעות לא תקינות.'); }
  return {...bundle,academic,knowledge,observed,warnings:[...new Set(warnings)]};
}

export function validateReport(report) {
  if (!report?.counts || !Array.isArray(report.records)) throw Error('דוח המקורות אינו תקין.');
  for (const key of ['attemptedPagesAndDocuments','accessedPagesAndDocuments','failedPagesAndDocuments']) if (!Number.isInteger(report.counts[key]) || report.counts[key]<0) throw Error('ספירת מקורות אינה תקינה.');
  for (const record of report.records) if (!record || !official(record.url) || !text(record.status)) throw Error('רשומת דוח אינה תקינה.');
  return report;
}
