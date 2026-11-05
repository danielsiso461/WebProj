const stop=new Set(['איך','איפה','היכן','מה','האם','של','את','על','עם','לי','אני','אפשר','יש','כמה','מתי','ניתן','למצוא','מוצאים','לגבי','שלי','בשביל','למה','הוא','היא','זה','זו','the','a']);
export const normalize=text=>String(text).normalize('NFKC').toLowerCase().replace(/["'״׳]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function flattenFAQ(kb){return kb.categories.flatMap(c=>c.subcategories.flatMap(s=>s.entries.map(e=>({...e,category:c.title,categoryId:c.id,subcategory:s.title}))));}
export function searchKnowledge(kb,query,{academicYear='all',limit=8}={}){
 const words=[...new Set(normalize(query).split(' ').filter(w=>w.length>1&&!stop.has(w)))];
 const courseCodes=normalize(query).match(/\b\d{5,6}\b/g)||[];
 const entries=flattenFAQ(kb).filter(e=>academicYear==='all'||e.academicYear===null||e.academicYear===academicYear);
 if(!words.length)return [];
 return entries.filter(e=>e.verificationStatus==='verified').filter(e=>!courseCodes.length||courseCodes.some(code=>new RegExp('\\b'+code+'\\b').test(e.question+' '+e.answer+' '+e.keywords.join(' ')))).map(entry=>{
  const title=normalize(entry.question+' '+entry.keywords.join(' '));const body=normalize(entry.answer);
  const score=words.reduce((score,w)=>score+(title.includes(w)?5:body.includes(w)?1:0),0);
  return {entry,score};
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.entry.id.localeCompare(b.entry.id)).slice(0,limit).map(x=>x.entry);
}
export function answerKnowledge(question,kb,sources,academicYear='all'){
 const entries=searchKnowledge(kb,question,{academicYear,limit:3});
 if(!entries.length)return {text:'לא נמצא במאגר מידע רשמי מאומת שעונה לשאלה. נסו מונח אחר או עיינו באתר המכללה. אין כאן גישה לחשבון האישי שלכם.',entries:[],sources:[]};
 const ids=new Set(entries.flatMap(e=>e.sourceIds));
 return {text:entries.map(e=>e.question+'\n'+e.answer).join('\n\n')+'\n\nהמידע הוא תקציר בלתי רשמי, נכון למועד הבדיקה. הנוסח במקור הרשמי קובע.',entries,sources:sources.filter(s=>ids.has(s.id))};
}
