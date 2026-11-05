import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read=async file=>JSON.parse(await readFile(path.join(root,file),'utf8'));
const registry=await read('data/programs.json');
const report=await read('data/source-report.json');
const shared=await read('data/shared-knowledge.json');
const planningConfig=await read('data/planning-windows.json');
const configuredWindows=planningConfig.windows.filter(w=>w.status==='verified').length;
report.runtimeCapabilities={...report.runtimeCapabilities,verifiedRegistrationWindows:configuredWindows};
const countFAQ=kb=>kb.categories.reduce((n,c)=>n+c.subcategories.reduce((m,s)=>m+s.entries.length,0),0);
const coverage=[];let courseCount=0,faqCount=countFAQ(shared);
for(const program of registry.programs){
 for(const entry of program.entryYears){
  const bundle=await read(`data/programs/${program.id}/${entry.year}.json`);
  const count=bundle.academic.courses.length;courseCount+=count;faqCount+=countFAQ(bundle.knowledge);
  coverage.push({programId:program.id,programName:program.name,degreeLevel:program.degreeLevel,entryYear:entry.year,coverage:bundle.coverage,courseRecords:count,programHttpStatus:program.httpStatus,curriculumHttpStatus:entry.curriculumHttpStatus,curriculumSourceUrl:entry.curriculumSourceUrl,sourceUrl:program.sourceUrl,retrievedAt:program.retrievedAt});
 }
}
report.programCoverage=coverage;
const attempts=report.records.filter(r=>r.kind!=='robots');
const successes=attempts.filter(r=>['accessed','headers_accessed'].includes(r.status));
report.counts={...report.counts,attemptedPagesAndDocuments:attempts.length,accessedPagesAndDocuments:successes.length,failedPagesAndDocuments:attempts.length-successes.length,headerOnlyChecks:attempts.filter(r=>r.method==='HEAD').length};
report.counts={...report.counts,degreePrograms:registry.programs.length,bachelorsPrograms:registry.programs.filter(p=>p.degreeLevel==='bsc').length,mastersPrograms:registry.programs.filter(p=>p.degreeLevel==='msc').length,courseRecordsAllPrograms:courseCount,faqEntries:faqCount,sharedFaqEntries:countFAQ(shared),programsWithCourseFacts:coverage.filter(c=>c.courseRecords>0).length};
report.missingDocuments=coverage.map(c=>({programId:c.programId,name:c.programName,year:c.entryYear,knownCurriculumUrl:c.curriculumSourceUrl,reason:c.coverage,documents:c.programId==='bsc-software'?['השלמת קורסי בחירה ודרישות מורכבות, לרבות שפה ופטורים','אימות אפשרויות רישום מלאות וקשרי הרצאה/תרגול/מעבדה לכל הקורסים']:c.courseRecords?['בדיקה מלאה של דרישות קדם, צמודים, תנאי מסלול ופטורים','השלמת סיווגי חובה/בחירה/השלמה והמלצות סמסטר חסרות','מערכת שעות ציבורית עם קשרי רכיבים ותוקף']:['תכנית לימודים ודרישות תואר לשנת הכניסה, עם טבלאות קורסים, נ״ז ותנאי קדם','מערכת שעות ציבורית עם קשרי רכיבים ותוקף']}));
await writeFile(path.join(root,'data/source-report.json'),JSON.stringify(report,null,2)+'\n');
const esc=t=>String(t??'לא נבדק').replaceAll('|','\\|').replaceAll('\n',' ');
const lines=['# דוח מקורות וכיסוי הנתונים','',`בדיקות המקורות בוצעו ב־${registry.retrievedAt}. זוהו ${registry.programs.length} תכניות בניווט הרשמי: ${report.counts.bachelorsPrograms} לתואר ראשון ו־${report.counts.mastersPrograms} לתואר שני. הופעה בניווט אינה קביעה בדבר הרשמה פתוחה או הסמכה. אין הנחה שכל מסלול או שנת כניסה נבדקו. תכניות לתעודת הוראה אינן תארי B.Sc./M.Sc. ולכן אינן ברשימת התארים.`,'',`נשמרו ${courseCount} רשומות קורסים, הנספרות בנפרד בכל תכנית ושנתון, ו־${faqCount} תשובות במאגרים, מהן ${countFAQ(shared)} משותפות. אלה שדות טבלאות חלקיים ולא בדיקת זכאות לתואר.`,'','## כיסוי לפי תכנית ושנת כניסה','','| תכנית | תואר | שנתון | HTTP עמוד תכנית | HTTP שנתון | רשומות קורסים | כיסוי |','| --- | --- | --- | --- | --- | --- | --- |'];
for(const c of coverage)lines.push(`| [${esc(c.programName)}](${c.sourceUrl}) | ${c.degreeLevel} | ${c.entryYear} | ${esc(c.programHttpStatus)} | ${esc(c.curriculumHttpStatus)} | ${c.courseRecords} | ${c.coverage} |`);
lines.push('','## רישום בדיקות הגישה','',`הדוח מרכז ${attempts.length} בדיקות מקור: ${attempts.filter(r=>r.httpStatus===200).length} תגובות HTTP 200 ו־${attempts.filter(r=>r.httpStatus===503).length} תגובות HTTP 503. מתוך תגובות 200, שלוש נבדקו באמצעות HEAD בלבד ומסמך אחד לא נקרא במלואו בגלל מגבלת גודל.`, '','קוד HTTP מתאר את התגובה שהתקבלה בפועל. קוד 200 אינו אישור שתוכן המסמך נבדק או שתוקפו עדכני. שגיאת 503 תועדה ללא עקיפת הגבלה. מסמך אחד החזיר 200 אך לא אונדקס בשל מגבלת המחקר של 4MB. robots.txt של info.braude.ac.il החזיר 404; לא הוצג בו איסור זחילה. robots.txt של האתר הראשי נקרא ונשמרה מדיניותו. לא נעשה ניסיון כניסה לחשבון פרטי.','', '| כתובת מקור | HTTP | תוצאה | תאריך אחזור |','| --- | --- | --- | --- |');
for(const r of report.records)lines.push(`| [${esc(r.pageTitle||r.title||r.linkTitle||r.url)}](${r.url}) | ${esc(r.httpStatus)} | ${esc(r.status)}${r.error?' — '+esc(r.error):''} | ${esc(r.retrievedAt)} |`);
lines.push('','## מידע כל השנה וחלון הכנה לרישום','', 'הצ׳אט בודק בזמן השאלה עד שני עמודים ציבוריים לפי הנושא והתואר, עם קטעי מקור, קישורים, HTTP ומועד אחזור. זהו חיפוש ללא AI; כשל רשת אינו מבטל את המידע המקומי. אין עדכון אוטומטי של תנאי קדם או מועדי רישום מתוצאות החיפוש.', '', `הרכבה אמיתית כפופה ל־data/planning-windows.json ולנתוני שעות מאומתים. הוגדרו ${configuredWindows} חלונות רישום מאומתים; זמינותם נבדקת גם לפי התאריך והשעות המתאימות. FAQ, חיפוש ועיון בקורסים נשארים זמינים. npm run semester:check מציג את החוסרים לקראת כל סמסטר. נתוני הדגמה נשארים תרגול נפרד.`, '', '## מגבלות מהותיות','','- השנתון הנתמך כרגע הוא 2026–2027 בלבד. שנים אחרות דורשות קבצים נפרדים ואימות נוסף.','- לתוכנה B.Sc. קיימות 44 רשומות וטיפול בדרישות קדם פשוטות; תנאים מורכבים נשארים חסומים.','- ב־11 תכניות נוספות אומתו שדות טבלה בלבד. תנאי הקדם לא הוסקו מהיעדרם.','- רשומות לתואר שני עשויות לכלול חובה, בחירה והשלמות; לא אושר סיווגן ולא הומצאה המלצת סמסטר.','- בהנדסת חשמל ובשני המסלולים הדו־חוגיים אין כרגע רשומות קורסים טעונות.','- נצפו 35 רכיבי הוראה בחמישה חיפושי קורסים הקשורים לתוכנה; 26 מופעים ללא שעות הושמטו. לא אומתו כל קשרי הרישום או התאמה למחלקה. בדיקת חפיפות ידנית אינה מערכת רישום מאושרת.','- קישורים למסמכי PDF/DOCX אומתו ברשימות הרשמיות. אין לייחס לתוכן שלא נקרא סיכום, מועדי הגשה או זכאות.','- GEMINI_API_KEY אינו מוגדר. FAQ מקומי וחיפוש בזמן השאלה במקורות רשמיים פועלים ללא מודל שפה.','- מסמכים מקוריים מלאים נשמרו זמנית מחוץ למאגר לצורך בדיקה; במאגר נשמרו מטא־נתונים ותקצירים בלבד.','');
await mkdir(path.join(root,'docs'),{recursive:true});
await writeFile(path.join(root,'docs/SOURCE_REPORT.md'),lines.join('\n'));
const missing=['# מסמכי מקור ובדיקות שעדיין חסרים','', 'בתחילת העבודה לא נמצאו מסמכי מקור ב־docs. אין לבקש סיסמאות או מסמכים פרטיים. אפשר להוסיף מסמכים ציבוריים שהותר שימוש בהם, עם URL, שנת כניסה, תאריך אחזור ושיוך תכנית. רשימה זו כוללת גם השלמת אימות למסמכים שכבר נפתחו; היא אינה טענה שהמסמך אינו קיים באתר.',''];
for(const item of report.missingDocuments){missing.push(`## ${item.name} — ${item.year}`,'',`מזהה תכנית: \`${item.programId}\`. מצב: \`${item.reason}\`.`,...(item.knownCurriculumUrl?['',`מקור שנתון ידוע: ${item.knownCurriculumUrl}`]:[]),'',...item.documents.map(d=>'- '+d),'');}
await writeFile(path.join(root,'docs/MISSING_SOURCE_DOCUMENTS.md'),missing.join('\n'));
console.log(`Report updated: ${coverage.length} program/year scopes, ${courseCount} course records, ${faqCount} FAQ entries.`);
