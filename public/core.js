import {planningAvailability} from './planning.js';
export const DAYS=['ראשון','שני','שלישי','רביעי','חמישי','שישי'];
const safeUrl=u=>{try{return new URL(u).protocol==='https:';}catch{return false;}};
const time=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
export function validateData(d){
 if(!d||d.schemaVersion!==1||!/^\d{4}-\d{4}$/.test(d.curriculumYear)||!safeUrl(d.sourceUrl)||!Array.isArray(d.courses)||!d.timetable)throw Error('מבנה נתונים לא תקין');
 if(!['verified','unavailable'].includes(d.status)||!['verified','demonstration','unavailable'].includes(d.timetable.status))throw Error('סטטוס מקור לא תקין');
 const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!Number.isNaN(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
 if(d.status==='verified'&&!date(d.verifiedAt))throw Error('חסר תאריך אימות התכנית');
 if(d.courses.length&&d.status!=='verified')throw Error('לא ניתן להשתמש בקורסים ללא אימות תכנית');
 if(d.timetable.status!=='unavailable'&&(!safeUrl(d.timetable.sourceUrl)||![1,2].includes(d.timetable.semester)||!/^\d{4}-\d{4}$/.test(d.timetable.academicYear)||!date(d.timetable.validFrom)||!date(d.timetable.validUntil)||d.timetable.validFrom>d.timetable.validUntil))throw Error('חסרים מקור וטווח תוקף מערכת');
 const ids=new Set();
 if(d.courses.length>500)throw Error('יותר מדי קורסים בקובץ');
 for(const c of d.courses){
  if(typeof c.id!=='string'||!c.id.trim()||ids.has(c.id)||typeof c.name!=='string'||!c.name.trim()||!((Number.isInteger(c.year)&&c.year>=1&&c.year<=4&&[1,2].includes(c.semester))||(c.year===null&&c.semester===null&&c.recommendationStatus==='unknown'))||!safeUrl(c.sourceUrl)||!(c.prerequisites===null||Array.isArray(c.prerequisites))||!Array.isArray(c.groups))throw Error('פרטי קורס לא תקינים או מזהה כפול');
  if(c.corequisites!==undefined&&(!Array.isArray(c.corequisites)||c.corequisites.some(x=>typeof x!=='string')))throw Error('מבנה קורסים צמודים לא תקין');
  if(c.credits!==undefined&&c.credits!==null&&(!Number.isFinite(c.credits)||c.credits<0))throw Error('נקודות זכות לא תקינות');
  ids.add(c.id);const groups=new Set();
  for(const g of c.groups){
   if(typeof g.id!=='string'||!g.id.trim()||groups.has(g.id)||!safeUrl(g.sourceUrl)||!date(g.verifiedAt)||!Array.isArray(g.meetings)||!g.meetings.length)throw Error('קבוצה ללא פרטי אימות ומפגשים');
   groups.add(g.id);
   for(const m of g.meetings)if(!Number.isInteger(m.day)||m.day<0||m.day>5||!time(m.start)||!time(m.end)||m.start>=m.end)throw Error('זמן מפגש לא תקין');
  }
 }
 for(const c of d.courses)if(c.prerequisites?.some(id=>typeof id!=='string'||!ids.has(id)||id===c.id))throw Error('דרישת קדם לא מוכרת או עצמית');
 for(const c of d.courses)if(c.corequisites?.some(id=>!ids.has(id)||id===c.id))throw Error('קורס צמוד לא מוכר או עצמי');
 return d;
}
export function recommend(d,{year,semester,completed=[]}){
 const done=new Set(completed);
 return d.courses.filter(c=>c.year===year&&c.semester===semester&&!done.has(c.id)).map(c=>{
  const missing=c.prerequisites===null?null:c.prerequisites.filter(p=>!done.has(p));
  return {...c,eligible:missing!==null&&missing.length===0,
   corequisitesNeeded:(c.corequisites||[]).filter(p=>!done.has(p)),
   reason:missing===null?'דרישות מורכבות או לא ידועות — נדרשת בדיקה ידנית':missing.map(p=>d.courses.find(x=>x.id===p)?.name||p).join(', ')};
 });
}
export function conflicts(a,b){return a.some(x=>b.some(y=>x.day===y.day&&x.start<y.end&&y.start<x.end));}
export function generateSchedules(d,options,now=new Date().toISOString()){
 const instant=now;
 now=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jerusalem'}).format(new Date(now));
 validateData(d);
 if(d.timetable.status==='verified'){
  const gate=planningAvailability(d,options,options.planningConfig||{schemaVersion:1,timezone:'Asia/Jerusalem',windows:[]},instant);
  if(!gate.enabled)return {schedules:[],error:gate.reason};
 }
 if(d.timetable.status==='unavailable')return {schedules:[],error:'אין נתוני מערכת שעות זמינים.'};
 if(options.semester!==d.timetable.semester)return {schedules:[],error:'אין שעות מאומתות לסמסטר שנבחר.'};
 if(options.academicYear&&options.academicYear!==d.timetable.academicYear)return {schedules:[],error:'השעות אינן שייכות לשנת הלימודים שנבחרה.'};
 if(now<d.timetable.validFrom||now>d.timetable.validUntil)return {schedules:[],error:'נתוני השעות אינם בתוקף לתאריך הנוכחי. לא נוצרה מערכת.'};
 const eligible=recommend(d,options);const selected=options.selected||eligible.filter(c=>c.eligible).map(c=>c.id);
 if(!selected.length)return {schedules:[],error:'יש לבחור לפחות קורס אחד.'};
 const courses=selected.map(id=>eligible.find(c=>c.id===id));
 if(courses.some(c=>!c||!c.eligible))return {schedules:[],error:'בחירה לא תקינה או דרישות קדם שלא הושלמו.'};
 const completed=new Set(options.completed||[]);
 if(courses.some(c=>(c.corequisites||[]).some(id=>!completed.has(id)&&!selected.includes(id))))return {schedules:[],error:'יש להשלים או לבחור יחד את כל הקורסים הצמודים הרשומים.'};
 const choices=courses.map(c=>c.groups.filter(g=>g.verifiedAt<=now&&g.meetings.every(m=>options.days.includes(m.day))));
 if(choices.some(g=>!g.length))return {schedules:[],error:'לחלק מהקורסים אין קבוצה מאומתת בימים שנבחרו.'};
 const schedules=[];let visits=0;let truncated=false;
 function visit(i,chosen,meetings){if(schedules.length>=12||++visits>20000){truncated=true;return;}if(i===courses.length){schedules.push([...chosen]);return;}for(const g of choices[i])if(!conflicts(meetings,g.meetings))visit(i+1,[...chosen,{courseId:courses[i].id,name:courses[i].name,...g}],[...meetings,...g.meetings]);}
 visit(0,[],[]);
 return {schedules,truncated,demonstration:d.timetable.status==='demonstration',error:schedules.length?'':'לא נמצאה מערכת ללא חפיפות. נסו להרחיב ימים או להפחית קורסים.'};
}
export function answer(question,sources){
 const q=question.trim().normalize('NFKC');
 if(!q)return {text:'כתבו שאלה כדי לחפש במקורות.',sources:[]};
 const ranked=sources.map(s=>({s,score:s.keywords.reduce((n,k)=>n+(q.includes(k)?1:0),0)})).filter(x=>x.score).sort((a,b)=>b.score-a.score).slice(0,3).map(x=>x.s);
 return {text:ranked.length?(ranked.some(s=>s.status!=='verified')?'נמצאו נקודות התחלה רלוונטיות. חלק מהמקורות לא נגישים לאימות.':'נמצאו מקורות שנבדקו. יש לעיין במקור הרשמי וברמת האימות של כל קישור.'):'לא נמצא מקור מקומי שתומך בתשובה לשאלה. אפשר להתחיל באתר המכללה; אין בידינו מידע מאומת בנושא.',sources:ranked.length?ranked:sources.filter(s=>s.id==='home')};
}
