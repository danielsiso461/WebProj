import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createApplication} from '../server.js';
// Deterministic transport fixture only; actual public-network lookup is checked separately.
const server=createApplication({search:async()=>({cached:false,notice:'Synthetic transport fixture for browser verification only.',results:[{url:'https://w3.braude.ac.il/forms/',title:'מקור לבדיקת הממשק',status:'accessed',httpStatus:200,retrievedAt:'2026-11-05T10:00:00Z',passages:['קטע סינתטי לבדיקת הצגת מקורות בלבד.'],links:[]}]})});
const dir=await mkdtemp(path.join(tmpdir(),'braude-browser-'));
let chrome,ws;const pending=new Map();let seq=0;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 chrome=spawn(process.env.CHROMIUM||'chromium',['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:'ignore'});
 chrome.on('error',e=>console.error(e.message));
 let port;
 for(let i=0;i<100;i++){try{port=(await readFile(path.join(dir,'DevToolsActivePort'),'utf8')).split('\n')[0];break;}catch{await delay(100);}}
 if(!port)throw Error('Chromium debugging endpoint did not start');
 const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(tabs[0].webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const {resolve,reject,timer}=pending.get(m.id);clearTimeout(timer);pending.delete(m.id);m.error?reject(Error(m.error.message)):resolve(m.result);}};
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;const timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},10000);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));});
 const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
 await call('Page.navigate',{url:base});
 for(let i=0;i<100;i++){if(await evaluate("document.querySelectorAll('#degree-program option[value]:not([value=\"\"])').length>0&&!document.getElementById('choose-degree').disabled&&document.querySelectorAll('#source-list .source').length>0"))break;await delay(100);}
 assert.equal(await evaluate("document.documentElement.dir"),'rtl');
 assert.equal(await evaluate("document.getElementById('planner-content').hidden"),true);
 const choose=async(level,id)=>{
  await evaluate(`document.getElementById('degree-level').value=${JSON.stringify(level)};document.getElementById('degree-level').dispatchEvent(new Event('change'));document.getElementById('degree-program').value=${JSON.stringify(id)};document.getElementById('degree-program').dispatchEvent(new Event('change'));document.getElementById('degree-form').requestSubmit();`);
  for(let i=0;i<100;i++){if(await evaluate("!document.getElementById('planner-content').hidden"))return;await delay(50);}throw Error('Degree selection did not finish');
 };
 await choose('bsc','bsc-software');
 assert.match(await evaluate("document.getElementById('courses').textContent"),/61741/);
 assert.equal(await evaluate("document.getElementById('global-error').textContent"),'');
 assert.equal(await evaluate("document.getElementById('generate').disabled"),true);
 assert.match(await evaluate("document.getElementById('planning-status').textContent"),/מועד רישום/);
 await evaluate("document.getElementById('assistant-tab').click();document.querySelector('[data-question]').click()");
 assert.equal(await evaluate("document.getElementById('assistant').hidden"),false);
 assert.match(await evaluate("document.getElementById('messages').textContent"),/מאגר הטפסים/);
 assert.equal(await evaluate("document.querySelector('#messages a').href"),'https://w3.braude.ac.il/forms/');
 for(let i=0;i<50;i++){if(await evaluate("document.querySelectorAll('.live-result').length>0"))break;await delay(50);}
 assert.match(await evaluate("document.querySelector('.live-result').textContent"),/HTTP 200/);
 await evaluate("document.getElementById('question').value='<img src=x onerror=alert(1)>';document.getElementById('chat-form').requestSubmit()");
 assert.equal(await evaluate("document.querySelectorAll('#messages img').length"),0);
 await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 assert.equal(await evaluate('document.documentElement.scrollWidth<=window.innerWidth'),true);
 await evaluate("document.getElementById('faq-tab').click();document.getElementById('faq-search').value='61741';document.getElementById('faq-search').dispatchEvent(new Event('input'))");
 assert.match(await evaluate("document.getElementById('faq-tree').textContent"),/מבוא למדעי המחשב/);
 await evaluate("document.getElementById('faq-search').value='';document.getElementById('faq-search').dispatchEvent(new Event('input'));document.getElementById('planner-tab').click();document.getElementById('change-degree').click()");
 await choose('msc','msc-software');
 assert.equal(await evaluate("document.getElementById('courses').textContent.includes('61741')"),false);
 assert.equal(await evaluate("document.querySelectorAll('#observed-meetings input').length"),0);
 assert.equal(await evaluate("document.getElementById('faq-tree').textContent.includes('61741')"),false);
 await evaluate("document.getElementById('change-degree').click()");
 await choose('bsc','bsc-software');
 assert.ok(await evaluate("document.querySelectorAll('#observed-meetings input').length>0"));
 await evaluate(`(async()=>{
  const b=await (await fetch('/api/program-data?program=bsc-software&year=2026-2027')).json();
  const sections=b.observed.sections;const inputs=document.querySelectorAll('#observed-meetings input');
  for(let i=0;i<sections.length;i++)for(let j=i+1;j<sections.length;j++){
   const a=sections[i],c=sections[j];
   if(a.courseId!==c.courseId&&a.semester===c.semester&&a.meetings.some(x=>c.meetings.some(y=>x.day===y.day&&x.start<y.end&&y.start<x.end))){inputs[i].click();inputs[j].click();return;}
  }throw Error('No real observed cross-course conflict fixture found');
 })()`);
 assert.match(await evaluate("document.getElementById('observed-conflicts').textContent"),/נמצאו חפיפות/);
 await evaluate("document.querySelectorAll('#observed-meetings input:checked').forEach(input=>input.click())");
 // Synthetic data for UI testing only; never added to the shipped dataset.
 const today=new Date().toISOString().slice(0,10);
 const year=Number(today.slice(0,4));
 const source='https://example.org/synthetic-test';
 const synthetic={schemaVersion:1,programId:'bsc-software',curriculumYear:`${year}-${year+1}`,status:'verified',sourceUrl:source,verifiedAt:today,timetable:{status:'demonstration',academicYear:`${year}-${year+1}`,semester:1,sourceUrl:source,validFrom:`${year}-01-01`,validUntil:`${year}-12-31`},courses:[{id:'TEST-ONLY',name:'Synthetic UI fixture',year:1,semester:1,sourceUrl:source,prerequisites:[],groups:[{id:'TEST-GROUP',sourceUrl:source,verifiedAt:today,meetings:[{day:0,start:'09:00',end:'10:00'}]}]}]};
 await evaluate(`document.getElementById('planner-tab').click();
 {const transfer=new DataTransfer();transfer.items.add(new File([${JSON.stringify(JSON.stringify(synthetic))}],'synthetic-test.json',{type:'application/json'}));const input=document.getElementById('import');input.files=transfer.files;input.dispatchEvent(new Event('change'));}`);
 for(let i=0;i<50;i++){if(await evaluate("document.getElementById('import-status').textContent.includes('נטען')"))break;await delay(50);}
 assert.equal(await evaluate("document.getElementById('generate').disabled"),false);
 await evaluate("document.getElementById('generate').click()");
 assert.match(await evaluate("document.getElementById('schedules').textContent"),/TEST-GROUP/);
 assert.match(await evaluate("document.getElementById('schedules').textContent"),/הדגמה בלבד/);
 await evaluate("document.querySelector('#completed input').click()");
 assert.match(await evaluate("document.getElementById('courses').textContent"),/אין רשומות נוספות/);
 console.log('Browser smoke passed: RTL, data loading, missing-data safety, tabs, sourced chat, injection escaping, mobile layout, JSON import, schedule generation and completed-course filtering, FAQ search, degree selection and cross-degree isolation, year-round information, live-source results and registration gate.');
}finally{
 ws?.close();chrome?.kill('SIGTERM');await new Promise(r=>server.close(r));await delay(200);await rm(dir,{recursive:true,force:true,maxRetries:3,retryDelay:100});
}
