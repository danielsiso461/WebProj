import {createDataClient} from './api-client.js';
import {validateRegistry,validateKnowledge,validateSources,validateProgramBundle,validateReport} from './data-validation.js';
import {planningAvailability,validatePlanningConfig} from './planning.js';
import {combineKnowledge,checkProgramImport} from './programs.js';
import {flattenFAQ,searchKnowledge,answerKnowledge} from './knowledge.js';
import {DAYS,validateData,recommend,generateSchedules,conflicts} from './core.js';
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;};
let data,sources=[],knowledge,sharedKnowledge,observed,registry,activeProgram,activeYear,planningConfig;let selectionVersion=0,selectionLoading=false,selectionCancelled=false,selectionAbort,initializationVersion=0,activeSpecificKnowledge=null,bundleWarnings=[],sharedKnowledgeLoading=true;
const client=createDataClient();
const emptyKnowledge=()=>({schemaVersion:1,categories:[]});
const emptyPlanning=()=>({schemaVersion:1,timezone:'Asia/Jerusalem',windows:[]});
sharedKnowledge=emptyKnowledge();knowledge=sharedKnowledge;planningConfig=emptyPlanning();
const completed=new Set();let selected=new Set();
function sourceLink(source){
 const box=el('div',undefined,'source');const a=el('a',source.title||'מקור');a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';box.append(a);
 if(source.description)box.append(el('p',source.description));
 const scope=source.status!=='verified'?'לא נגיש לאימות':source.verificationScope==='official_listing_only'?'הקישור אומת ברשימה הרשמית; תוכן המסמך לא סוכם':source.verificationScope==='document_listing'?'רשימת המסמכים אומתה':source.verificationScope==='curriculum_table_fields'?'נבדקו שדות טבלה; דרישות ומסלולים לא בהכרח פוענחו':'תוכן העמוד נבדק';
 box.append(el('small',scope+' · '+(source.checkedAt||'תאריך לא ידוע')+(source.academicYear?' · שנתון '+source.academicYear:'')));return box;
}
function options(){return {year:Number($('year').value),semester:Number($('semester').value),completed:[...completed],days:[...document.querySelectorAll('#days input:checked')].map(x=>Number(x.value)),academicYear:$('curriculum-select').value,planningConfig,selected:[...selected]};}
function render({resetSelection=false}={}){
 const recommendations=recommend(data,options());const eligibleIds=recommendations.filter(c=>c.eligible).map(c=>c.id);selected=new Set(resetSelection?eligibleIds:[...selected].filter(id=>eligibleIds.includes(id)));
 $('curriculum-year').textContent=data.curriculumYear;
 $('curriculum-select').replaceChildren(new Option(data.curriculumYear,data.curriculumYear));
 $('data-notice').textContent=[data.notice||'',...bundleWarnings,data.status==='verified'?'תכנית שסומנה כמאומתת בקובץ · '+data.verifiedAt:'תכנית הלימודים אינה זמינה לאימות.',data.timetable.status==='demonstration'?'שעות להדגמה בלבד — אין להשתמש לרישום.':data.timetable.status==='verified'?'שעות שסומנו כמאומתות בקובץ; יש לבדוק מול המכללה.':'אין קבוצות או שעות זמינות.',data.timetable.validUntil?'תוקף שעות: '+data.timetable.validFrom+' עד '+data.timetable.validUntil:''].filter(Boolean).join(' ');
 $('completed').replaceChildren();
 if(!data.courses.length)$('completed').append(el('p','אין רשימת קורסים זמינה.','muted'));
 for(const c of data.courses){const label=el('label',undefined,'check-row');const input=el('input');input.type='checkbox';input.dataset.courseId=c.id;input.checked=completed.has(c.id);input.addEventListener('change',()=>{
  const focused=document.activeElement===input;const scrollTop=$('completed').scrollTop;
  input.checked?completed.add(c.id):completed.delete(c.id);render();
  if(focused)[...$('completed').querySelectorAll('input')].find(node=>node.dataset.courseId===c.id)?.focus({preventScroll:true});
  $('completed').scrollTop=scrollTop;
 });const name=el('span');name.append(c.name+' (',el('bdi',c.id),')');label.append(input,name);$('completed').append(label);}
 $('courses').replaceChildren();
 if(!recommendations.length)$('courses').append(el('p',data.courses.length?(data.courses.every(c=>c.year===null)?'רשומות קורסים זמינות במאגר הידע. טרם חולצה המלצה מאומתת לפי סמסטר לתכנית זו.':'אין רשומות נוספות לשנה ולסמסטר שנבחרו בכיסוי הנוכחי.'):'אין כרגע קורסים שאפשר להמליץ עליהם ללא המצאת נתונים. אפשר לטעון קובץ מאומת לפי התיעוד.','empty'));
 for(const c of recommendations){const row=el('div',undefined,'course');const label=el('label',undefined,'check-row');const input=el('input');input.type='checkbox';input.disabled=!c.eligible;input.checked=selected.has(c.id);input.addEventListener('change',()=>{input.checked?selected.add(c.id):selected.delete(c.id);invalidate();});label.append(input,el('strong',c.name));row.append(label,el('small',`${c.id} · ${c.eligible?'דרישות הקדם הרשומות הושלמו':'לא זמין: '+c.reason}`));if(c.credits!==undefined)row.append(el('small',c.credits===null?'נ״ז: לא צוין מספר':c.credits+' נ״ז'));if(c.corequisites?.length)row.append(el('small','קורסים צמודים: '+c.corequisites.join(', ')));if(c.requirementsText)row.append(el('p',c.requirementsText,'muted'));const a=el('a','מקור הקורס ↗');a.href=c.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';row.append(a);$('courses').append(row);}
 updatePlanningGate();invalidate();
}
function updatePlanningGate(){
 if(!data||!planningConfig)return;const gate=planningAvailability(data,options(),planningConfig);
 $('planning-status').textContent=gate.reason;$('generate').disabled=!data.courses.length||!gate.enabled;
 $('generate').textContent=gate.mode==='demonstration'?'יצירת מערכות להדגמה ←':'יצירת מערכות אפשריות ←';
 $('registration-source').replaceChildren();if(gate.window){const a=el('a','מקור מועד הרישום ↗');a.href=gate.window.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';$('registration-source').append(a);}
}
setInterval(()=>data&&updatePlanningGate(),60000);
function invalidate(){$('schedules').replaceChildren(el('p','לא נוצרה מערכת לבחירה הנוכחית. לחצו על יצירת מערכות כאשר נתוני המקור זמינים.','empty'));}
for(let day=0;day<DAYS.length;day++){const label=el('label',undefined,'day');const input=el('input');input.type='checkbox';input.value=day;input.checked=day<5;input.addEventListener('change',invalidate);label.append(input,el('span',DAYS[day]));$('days').append(label);}
for(const id of ['year','semester'])$(id).addEventListener('change',()=>data&&render({resetSelection:true}));
$('generate').addEventListener('click',()=>{
 if(!data)return;updatePlanningGate();const result=generateSchedules(data,options());const host=$('schedules');host.replaceChildren();
 if(result.error){host.append(el('p',result.error,'warning'));return;}
 host.append(el('p',result.demonstration?'הדגמה בלבד — אלה אינם נתונים לרישום.':'הצעות בלתי רשמיות; יש לאמת שעות וקבוצות מול המכללה.','warning'));
 host.append(el('p',`${result.schedules.length} חלופות נמצאו${result.truncated?' · החיפוש מוגבל; ייתכנו חלופות נוספות':''}`));
 result.schedules.forEach((schedule,i)=>{const details=el('details');details.open=i===0;details.append(el('summary','חלופה '+(i+1)));const wrap=el('div',undefined,'table-wrap');const table=el('table');const head=el('thead');const tr=el('tr');for(const title of ['יום','שעות','קורס','קבוצה','מקור'])tr.append(el('th',title));head.append(tr);table.append(head);const body=el('tbody');const meetings=schedule.flatMap(g=>g.meetings.map(m=>({...m,group:g}))).sort((a,b)=>a.day-b.day||a.start.localeCompare(b.start));for(const m of meetings){const row=el('tr');for(const t of [DAYS[m.day],m.start+'–'+m.end,m.group.name,m.group.id])row.append(el('td',t));const td=el('td');const link=el('a','מקור ↗');link.href=m.group.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';td.append(link);row.append(td);body.append(row);}table.append(body);wrap.append(table);details.append(wrap);host.append(details);});
});
$('import').addEventListener('change',async e=>{
 const version=selectionVersion,programId=activeProgram?.id,year=activeYear;
 try{
  const file=e.target.files[0];if(!file)return;if(!programId)throw Error('יש לבחור תואר ושנתון לפני טעינה.');
  if(file.size>1024*1024)throw Error('הקובץ גדול מדי — עד 1MB');
  const text=await file.text();if(version!==selectionVersion)return;
  const imported=checkProgramImport(validateData(JSON.parse(text)),programId,year);
  data=imported;completed.clear();render({resetSelection:true});$('import-status').textContent='הקובץ נטען מקומית. יש לבדוק את אמינות המקורות; לא בוצע אימות מול המכללה.';
 }catch(err){if(version===selectionVersion)$('import-status').textContent='הטעינה נכשלה: '+err.message;}
});
for(const [button,section] of [['planner-tab','planner'],['assistant-tab','assistant'],['faq-tab','faq']])$(button).addEventListener('click',()=>{for(const [b,s] of [['planner-tab','planner'],['assistant-tab','assistant'],['faq-tab','faq']]){$(s).hidden=s!==section;$(b).classList.toggle('active',b===button);$(b).setAttribute('aria-pressed',String(b===button));}});
async function lookupCurrentSources(q,bot,version){
 const live=el('div','מחפש כעת במקורות הציבוריים הרשמיים…','live-search');bot.append(live);
 try{
  const result=await client.search({question:q,programId:activeProgram?.id,entryYear:activeYear},{signal:AbortSignal.timeout(50000)});
  if(version!==selectionVersion||!bot.isConnected)return;
  live.replaceChildren(el('strong',result.cached?'בדיקה אחרונה במקורות (מטמון עד 10 דקות)':'בדיקה כעת במקורות הרשמיים'));
  live.append(el('p',result.notice));
  for(const page of result.results){
   const row=el('div',undefined,'live-result');const link=el('a',page.title);link.href=page.url;link.target='_blank';link.rel='noopener noreferrer';row.append(link);
   row.append(el('small',' · '+(page.httpStatus?'HTTP '+page.httpStatus:page.status)+(page.retrievedAt?' · '+new Date(page.retrievedAt).toLocaleString('he-IL',{timeZone:'Asia/Jerusalem'}):'')));
   if(page.status!=='accessed')row.append(el('p',page.error||'לא ניתן היה לקרוא את המקור כעת; המידע המקומי לעיל לא אומת מחדש.'));
   else{
    if(!page.passages.length)row.append(el('p','העמוד נפתח, אך לא נמצא בו קטע ממוקד לשאלה. אפשר לעיין במקור.'));
    for(const passage of page.passages)row.append(el('blockquote',passage));
    for(const discovered of page.links){const a=el('a','קישור שאותר בעמוד: '+discovered.title);a.href=discovered.url;a.target='_blank';a.rel='noopener noreferrer';row.append(a);}
   }
   live.append(row);
  }
 }catch(error){if(version===selectionVersion&&bot.isConnected)live.textContent=(client.mode==='static'?error.message:'החיפוש העדכני לא הושלם. התקציר המקומי עדיין זמין עם המקורות ותאריך האימות שלו.');}
}
function ask(q){
 if(!q.trim())return;const user=el('article',undefined,'message user');user.append(el('strong','אתם'),el('p',q));
 const response=knowledge?answerKnowledge(q,knowledge,sources,$('knowledge-year').value):{text:'מאגר הידע טרם נטען. נסו שוב לאחר טעינתו.',sources:[]};
 if(sharedKnowledgeLoading&&!response.entries?.length)response.text='מאגר הידע המקומי עדיין נטען. בינתיים מתבצעת בדיקה במקורות הרשמיים; אפשר לנסות שוב לאחר השלמת הטעינה.';
 const bot=el('article',undefined,'message bot');bot.append(el('strong','מדריך המקורות · תקציר מקומי'),el('p',response.text));
 for(const source of response.sources)bot.append(sourceLink(source));$('messages').append(user,bot);bot.scrollIntoView({block:'nearest'});$('question').value='';
 void lookupCurrentSources(q,bot,selectionVersion);
}
$('chat-form').addEventListener('submit',e=>{e.preventDefault();ask($('question').value);});
for(const button of document.querySelectorAll('[data-question]'))button.addEventListener('click',()=>ask(button.dataset.question));
function renderFAQ(){
 if(!knowledge)return;
 const query=$('faq-search').value.trim();const year=$('knowledge-year').value;
 const matches=query?new Set(searchKnowledge(knowledge,query,{academicYear:year,limit:100}).map(e=>e.id)):null;
 const host=$('faq-tree');host.replaceChildren();let count=0;
 for(const category of knowledge.categories){
  const outer=el('details',undefined,'faq-category');outer.open=Boolean(query);outer.append(el('summary',category.title));
  let categoryCount=0;
  for(const sub of category.subcategories){
   const entries=sub.entries.filter(e=>(year==='all'||e.academicYear===null||e.academicYear===year)&&(!matches||matches.has(e.id)));
   if(!entries.length)continue;
   const inner=el('details',undefined,'faq-subcategory');inner.open=Boolean(query);inner.append(el('summary',sub.title));
   for(const entry of entries){const item=el('details',undefined,'faq-entry');item.open=Boolean(query);item.append(el('summary',entry.question),el('p',entry.answer),el('small','נבדק: '+entry.retrievedAt+' · '+(entry.academicYear?'שנתון '+entry.academicYear:'מידע כללי')));for(const id of entry.sourceIds){const source=sources.find(s=>s.id===id);if(source)item.append(sourceLink(source));}inner.append(item);}
   categoryCount+=entries.length;outer.append(inner);
  }
  if(categoryCount){host.append(outer);count+=categoryCount;}
 }
 $('faq-status').textContent=count?count+' תשובות במאגר לפי הסינון הנוכחי':'לא נמצא מידע מתאים. נסו חיפוש אחר; לא נוספה תשובה שאינה במקורות.';
}
$('faq-search').addEventListener('input',renderFAQ);$('knowledge-year').addEventListener('change',renderFAQ);
function renderObserved(){
 const selectedMeetings=new Set();const host=$('observed-meetings');host.replaceChildren();
 $('observed-status').textContent=observed?.notice||'לא חולצו מפגשים מאומתים לתכנית ולשנתון אלה.';
 for(const section of observed?.sections||[]){
  const label=el('label',undefined,'check-row');const input=el('input');input.type='checkbox';
  label.append(input,el('span',section.courseId+' · '+section.courseName+' · '+section.type+' '+section.sectionId+' · '+section.capacityStatus));host.append(label);
  for(const m of section.meetings)host.append(el('small',DAYS[m.day]+' '+m.start+'–'+m.end+' · סמסטר '+section.semester,'meeting-line'));
  const a=el('a','מקור: חפשו את קוד הקורס בידיעון ↗');a.href=observed.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';host.append(a);
  input.addEventListener('change',()=>{input.checked?selectedMeetings.add(section):selectedMeetings.delete(section);const chosen=[...selectedMeetings];const pairs=[];for(let i=0;i<chosen.length;i++)for(let j=i+1;j<chosen.length;j++)if(chosen[i].semester===chosen[j].semester&&conflicts(chosen[i].meetings,chosen[j].meetings))pairs.push(chosen[i].courseId+' '+chosen[i].type+' / '+chosen[j].courseId+' '+chosen[j].type);$('observed-conflicts').textContent=!chosen.length?'בחרו מפגשים להשוואה.':pairs.length?'נמצאו חפיפות: '+pairs.join('; '):'לא נמצאו חפיפות בין המפגשים שנבחרו בלבד. אין בכך אישור לשילוב רישום מלא.';});
 }
}
function placeholder(select,message){select.replaceChildren(new Option(message,''));select.disabled=true;}
function renderDegreeOptions(){
 if(!registry)return;
 const programs=registry.programs.filter(p=>p.degreeLevel===$('degree-level').value);
 $('degree-level').disabled=false;
 if(programs.length){$('degree-program').replaceChildren(...programs.map(p=>new Option(p.name,p.id)));$('degree-program').disabled=false;}
 else placeholder($('degree-program'),'אין כרגע תכניות ברמת התואר הזו');
 renderDegreeYears();
}
function renderDegreeYears(){
 const program=registry?.programs.find(p=>p.id===$('degree-program').value&&p.degreeLevel===$('degree-level').value);
 $('degree-program-name').textContent=program?.name.length>30?program.name:'';
 $('degree-program').title=program?.name||'';
 if(program?.entryYears.length){$('degree-entry-year').replaceChildren(...program.entryYears.map(y=>new Option(y.year,y.year)));$('degree-entry-year').disabled=false;}
 else placeholder($('degree-entry-year'),'אין שנות כניסה מאומתות לבחירה הזו');
 renderCoverage();
}
function renderCoverage(){
 const program=registry?.programs.find(p=>p.id===$('degree-program').value&&p.degreeLevel===$('degree-level').value);
 const year=program?.entryYears.find(y=>y.year===$('degree-entry-year').value);
 $('degree-coverage').textContent=selectionLoading?'טוען את נתוני התכנית שנבחרה…':year?.coverageLabel||'אין כרגע נתוני שנתון לתכנית זו.';
 $('choose-degree').disabled=selectionLoading||!year;
 $('choose-degree').textContent=selectionLoading?'טעינת התכנית…':'בחירת התכנית והמשך לתכנון ←';
 $('degree-form').setAttribute('aria-busy',String(selectionLoading));
 $('degree-load-status').textContent=selectionLoading?'טוען את התכנית… אפשר לשנות בחירה כדי לבטל את הטעינה.':selectionCancelled?'הטעינה בוטלה בעקבות שינוי הבחירה. אפשר לבחור תכנית ולהמשיך.':'';
}
function cancelSelection(){
 selectionCancelled=selectionLoading;
 ++selectionVersion;selectionAbort?.abort();selectionAbort=null;selectionLoading=false;$('degree-error').textContent='';
}
$('degree-level').addEventListener('change',()=>{cancelSelection();renderDegreeOptions();});
$('degree-program').addEventListener('change',()=>{cancelSelection();renderDegreeYears();});
$('degree-entry-year').addEventListener('change',()=>{cancelSelection();renderCoverage();});
$('degree-form').addEventListener('submit',async e=>{
 e.preventDefault();if(selectionLoading)return;
 const program=registry?.programs.find(p=>p.id===$('degree-program').value&&p.degreeLevel===$('degree-level').value);
 const year=$('degree-entry-year').value;
 if(!program?.entryYears.some(y=>y.year===year)){$('degree-error').textContent='יש לבחור תואר, תכנית ושנת כניסה תקינים.';return;}
 cancelSelection();const version=selectionVersion;selectionAbort=new AbortController();selectionLoading=true;renderCoverage();
 try{
  const raw=await client.bundle(program.id,year,{signal:selectionAbort.signal});
  if(version!==selectionVersion)return;
  const bundle=validateProgramBundle(raw,program.id,year);
  const scopedKnowledge=combineKnowledge(sharedKnowledge,bundle.knowledge,program.id,year);
  data=bundle.academic;knowledge=scopedKnowledge;activeSpecificKnowledge=bundle.knowledge;observed=bundle.observed;bundleWarnings=bundle.warnings;activeProgram=program;activeYear=year;
  $('knowledge-year').replaceChildren(new Option('כל המידע הזמין','all'),new Option(year+' ומידע כללי',year));
  completed.clear();selected.clear();$('year').value='1';$('semester').value='1';$('import').value='';$('import-status').textContent='';
  render({resetSelection:true});renderFAQ();renderObserved();$('observed-conflicts').textContent='';
  $('active-degree-name').replaceChildren((program.degreeLevel==='msc'?'תואר שני · ':'תואר ראשון · ')+program.name+' · ',el('bdi',year));
  $('degree-selection').hidden=true;$('planner-content').hidden=false;$('planner-heading').focus();
  updateKnowledgeScope();
  $('messages').replaceChildren(el('article','הבחירה עודכנה: '+program.name+' · '+year+'. התשובות יחפשו במידע הכללי ובמאגר התכנית הזו בלבד.','message bot'));
 }catch(err){if(version===selectionVersion){$('degree-error').textContent=err.message+' אפשר לנסות שוב או לבחור תכנית אחרת.';$('degree-error').focus();}}
 finally{if(version===selectionVersion){selectionLoading=false;renderCoverage();}}
});
function updateKnowledgeScope(){
 $('knowledge-scope').textContent=activeProgram?'מידע משותף לכל הסטודנטים + מידע ייעודי ל'+activeProgram.name+' · '+activeYear:'מידע כללי לכל הסטודנטים; יש לבחור תואר כדי לראות מידע ייעודי.';
 $('kb-count').textContent=flattenFAQ(knowledge).length+(activeProgram?' תשובות · '+knowledge.categories.length+' נושאים':' תשובות כלליות');
}
$('change-degree').addEventListener('click',()=>{
 cancelSelection();$('knowledge-year').replaceChildren(new Option('מידע כללי לכל הסטודנטים','all'));activeProgram=null;activeYear=null;activeSpecificKnowledge=null;bundleWarnings=[];data=null;observed=null;completed.clear();selected.clear();knowledge=sharedKnowledge;renderFAQ();updateKnowledgeScope();
 $('generate').disabled=true;$('planner-content').hidden=true;$('degree-selection').hidden=false;renderCoverage();$('degree-heading').focus();
 $('messages').replaceChildren(el('article','בחירת התואר אופסה. החיפוש כעת במידע הכללי בלבד.','message bot'));
});
async function initialize(){
 const version=++initializationVersion;sharedKnowledgeLoading=true;cancelSelection();registry=null;document.documentElement.dataset.dataState='loading';
 $('degree-form').setAttribute('aria-busy','true');$('degree-load-status').textContent='טוען את רשימת התכניות…';
 $('degree-level').disabled=true;placeholder($('degree-program'),'טוען תכניות…');placeholder($('degree-entry-year'),'טוען שנות כניסה…');$('choose-degree').disabled=true;
 $('retry-data').hidden=true;$('degree-error').textContent='';$('global-error').textContent='';$('degree-coverage').textContent='טוען את רשימת התכניות…';
 let catalogError;
 try{const catalog=validateRegistry(await client.catalog());if(version!==initializationVersion)return;registry=catalog;renderDegreeOptions();}
 catch(error){$('degree-form').setAttribute('aria-busy','false');$('degree-load-status').textContent='טעינת רשימת התכניות נכשלה. אפשר לנסות שוב.';catalogError=error.message;$('degree-error').textContent='לא ניתן לטעון את רשימת התכניות. '+catalogError;placeholder($('degree-program'),'רשימת התכניות לא נטענה');placeholder($('degree-entry-year'),'יש לטעון תכניות תחילה');$('degree-coverage').textContent='אפשר לנסות טעינה מחדש. כלי המידע אינם תלויים בזמינות התכנון.';$('retry-data').hidden=false;}
 const results=await Promise.allSettled([
  client.sources().then(validateSources),client.knowledge().then(validateKnowledge),
  client.report().then(validateReport),
  client.planning().then(validatePlanningConfig)
 ]);
 if(version!==initializationVersion)return;
 sharedKnowledgeLoading=false;document.documentElement.dataset.dataState=catalogError||results.some(r=>r.status==='rejected')?'partial':'ready';
 const labels=['רשימת המקורות','מאגר הידע הכללי','דוח המקורות','מועדי הרישום'];
 const warnings=results.flatMap((r,i)=>r.status==='rejected'?[labels[i]+' לא נטען.']:[]);
 sources=results[0].status==='fulfilled'?results[0].value:[];
 sharedKnowledge=results[1].status==='fulfilled'?results[1].value:emptyKnowledge();
 planningConfig=results[3].status==='fulfilled'?results[3].value:emptyPlanning();
 knowledge=activeProgram?combineKnowledge(sharedKnowledge,activeSpecificKnowledge,activeProgram.id,activeYear):sharedKnowledge;
 renderFAQ();updateKnowledgeScope();if(data)updatePlanningGate();
 $('source-list').replaceChildren(...sources.map(sourceLink));
 $('research-report').replaceChildren();
 if(results[2].status==='fulfilled'){
  const report=results[2].value;
  $('research-report').append(el('p','נבדקו '+report.counts.attemptedPagesAndDocuments+' עמודים ומסמכים: '+report.counts.accessedPagesAndDocuments+' נפתחו, '+report.counts.failedPagesAndDocuments+' לא נקראו בהצלחה. נתוני הגישה אינם מבטיחים שכל התוכן סוכם.'));
  for(const record of report.records){const row=el('p',undefined,'report-row');const a=el('a',record.pageTitle||record.title||record.linkTitle||record.url);a.href=record.url;a.target='_blank';a.rel='noopener noreferrer';row.append(a,el('small',' · HTTP '+(record.httpStatus??'לא התקבלה תגובה')+' · '+record.status+(record.error?' · '+record.error:'')));$('research-report').append(row);}
 }else $('research-report').append(el('p','דוח המקורות אינו זמין כעת. אפשר להמשיך בבחירת תואר ובעיון בנתונים שנטענו.'));
 $('global-error').textContent=[...(catalogError?['לא ניתן לטעון את רשימת התכניות. '+catalogError]:[]),...warnings,...(client.mode==='static'?['המידע נטען מקובצי המאגר. חיפוש עדכני במכללה דורש הפעלת שרת היישום.']:[])].join(' ');
 $('retry-data').hidden=!catalogError&&!warnings.length;
}
$('retry-data').addEventListener('click',()=>void initialize());
document.dispatchEvent(new Event('academic-assistant:ready'));
void initialize();
