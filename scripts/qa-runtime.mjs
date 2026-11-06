// Independent runtime/API/browser/data audit. Node 22+, Chromium on PATH.
// Usage: node qa-runtime.mjs <checkout> <output>
import {readFile,writeFile,mkdir,cp} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const [target,output]=process.argv.slice(2).map(p=>path.resolve(p));
await mkdir(output,{recursive:true});
const {createApplication}=await import(pathToFileURL(path.join(target,'server.js')));
const {validateData}=await import(pathToFileURL(path.join(target,'public/core.js')));
const read=async file=>JSON.parse(await readFile(path.join(target,file),'utf8'));
const registry=await read('data/programs.json');
const report={target,api:[],data:[],browser:[],layouts:[],exceptions:[],consoleErrors:[],failedRequests:[],httpErrors:[],notes:[]};
const check=(list,name,actual,expected)=>{const pass=JSON.stringify(actual)===JSON.stringify(expected);list.push({name,actual,expected,pass});return pass;};
const server=createApplication({search:async(question,kb,sources,scope)=>({notice:'Independent QA search transport fixture; no live college request',results:[],cached:false,scope})});
await new Promise((r,j)=>{server.once('error',j);server.listen(0,'127.0.0.1',r);});
const base='http://127.0.0.1:'+server.address().port;
let browser;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function browserOpen(){
 const profile=path.join(output,'chrome-profile');
 const chrome=spawn(process.env.CHROMIUM||'chromium',['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
 let port;for(let i=0;i<100;i++){try{port=(await readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];break;}catch{await sleep(100);}}
 assert.ok(port,'Chromium starts');
 const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 const ws=new WebSocket(tabs[0].webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 let sequence=0,intercept;const pending=new Map();
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;const timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},10000);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));});
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);clearTimeout(p.timer);pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}
  if(m.method==='Runtime.exceptionThrown')report.exceptions.push(m.params.exceptionDetails);
  if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')report.consoleErrors.push(m.params.args.map(a=>a.value||a.description));
  if(m.method==='Network.loadingFailed')report.failedRequests.push(m.params);
  if(m.method==='Network.responseReceived'&&m.params.response.status>=400)report.httpErrors.push({url:m.params.response.url,status:m.params.response.status});
  if(m.method==='Fetch.requestPaused')void intercept(m.params).catch(e=>report.exceptions.push(String(e)));
 };
 await call('Page.enable');await call('Runtime.enable');await call('Network.enable');
 const evaluate=async expression=>{let r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
 const wait=async expression=>{for(let i=0;i<160;i++){if(await evaluate(expression))return;await sleep(50);}throw Error('Timed out '+expression);};
 const click=async selector=>{let p=await evaluate(`(()=>{let e=document.querySelector(${JSON.stringify(selector)});e.scrollIntoView({block:'center'});let r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);for(let type of ['mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,...p,button:'left',clickCount:1});};
 const key=async(key,code,windowsVirtualKeyCode)=>{for(let type of ['rawKeyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode});};
 const select=async(selector,value)=>{let index=await evaluate(`[...document.querySelector(${JSON.stringify(selector)}).options].findIndex(x=>x.value===${JSON.stringify(value)})`);assert.ok(index>=0,value);await click(selector);await key('Home','Home',36);for(let i=0;i<index;i++)await key('ArrowDown','ArrowDown',40);await key('Enter','Enter',13);await key('Tab','Tab',9);await wait(`document.querySelector(${JSON.stringify(selector)}).value===${JSON.stringify(value)}`);};
 return {call,evaluate,wait,click,key,select,
  navigate:async(url=base)=>{await call('Page.navigate',{url});await wait("document.readyState==='complete'");},
  screenshot:async name=>{let r=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});await writeFile(path.join(output,name+'.png'),Buffer.from(r.data,'base64'));},
  fault:async endpoint=>{intercept=async p=>call('Fetch.fulfillRequest',{requestId:p.requestId,responseCode:503,responseHeaders:[{name:'Content-Type',value:'application/json'}],body:Buffer.from('{"error":"Independent QA synthetic failure"}').toString('base64')});await call('Fetch.enable',{patterns:[{urlPattern:'*'+endpoint+'*',requestStage:'Request'}]});},
  close:async()=>{ws.close();chrome.kill('SIGTERM');}
 };
}
try{
 // Every route, all registered bundles and negative server contracts.
 for(const route of ['/','/index.html','/public/index.html','/style.css','/app.js','/core.js','/knowledge.js','/programs.js','/planning.js','/api/academic','/api/sources','/api/knowledge','/api/programs','/api/planning-windows','/api/source-report','/api/observed-timetable']){
  const r=await fetch(base+route);const text=await r.text();report.api.push({name:'GET '+route,status:r.status,contentType:r.headers.get('content-type'),pass:r.status===200});
  if(route.startsWith('/api/')&&r.ok)check(report.api,'JSON '+route,typeof JSON.parse(text),'object');
 }
 for(const program of registry.programs)for(const entry of program.entryYears){
  const r=await fetch(base+'/api/program-data?'+new URLSearchParams({program:program.id,year:entry.year}));const bundle=await r.json();check(report.api,'bundle '+program.id,[r.status,bundle.programId,bundle.entryYear],[200,program.id,entry.year]);
  let error;try{validateData(bundle.academic);}catch(e){error=e.message;}
  const courses=bundle.academic.courses,ids=new Set(courses.map(c=>c.id));
  report.data.push({program:program.id,degree:program.degreeLevel,year:entry.year,status:bundle.academic.status,courses:courses.length,duplicates:courses.length-ids.size,unknownPrerequisites:courses.flatMap(c=>(c.prerequisites||[]).filter(p=>!ids.has(p))),missingCredits:courses.filter(c=>c.credits===undefined||c.credits===null).length,unknownRequirements:courses.filter(c=>c.prerequisites===null).length,unclassifiedSemesters:courses.filter(c=>c.year===null).length,validationError:error||null});
 }
 for(const query of ['', '?program=unknown&year=2026-2027','?program=bsc-software','?program=bsc-software&year=1900-1901','?program=msc-software&year=2025-2026','?program=../../server&year=2026-2027','?program[]=bsc-software&year=2026-2027']){const r=await fetch(base+'/api/program-data'+query);check(report.api,'invalid bundle '+query,r.status,404);}
 check(report.api,'unsupported method',(await fetch(base+'/api/programs',{method:'PUT'})).status,405);
 const head=await fetch(base+'/api/programs',{method:'HEAD'});check(report.api,'HEAD',[head.status,await head.text()],[200,'']);
 const cases=[['valid',{question:'טפסים'},200],['missing',{},400],['empty',{question:''},400],['wrong type',{question:7},400],['long',{question:'x'.repeat(1001)},400],['oversize',{question:'x'.repeat(9000)},413],['unknown scope',{question:'x',programId:'phd',entryYear:'2026-2027'},400],['missing year',{question:'x',programId:'bsc-software'},400]];
 for(const [name,body,status] of cases){const r=await fetch(base+'/api/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const json=await r.json();check(report.api,'search '+name,r.status,status);if(status!==200)check(report.api,'search error '+name,typeof json.error,'string');}
 for(const [name,opts,status] of [['malformed',{headers:{'Content-Type':'application/json'},body:'{'},400],['wrong MIME',{body:'hello'},415],['cross-origin',{headers:{'Content-Type':'application/json',Origin:'https://example.org'},body:'{"question":"x"}'},403]])check(report.api,name,(await fetch(base+'/api/search',{method:'POST',...opts})).status,status);
 browser=await browserOpen();const {call,evaluate,wait,click,select,key}=browser;
 await browser.navigate();await wait("!document.getElementById('choose-degree').disabled");
 check(report.browser,'Hebrew/RTL',await evaluate('[document.documentElement.lang,document.documentElement.dir]'),['he','rtl']);
 await select('#degree-program','bsc-software');await click('#choose-degree');await wait("!document.getElementById('planner-content').hidden");
 check(report.browser,'BSc course 61741 visible',await evaluate("document.getElementById('courses').textContent.includes('61741')"),true);
 check(report.browser,'real generation safely unavailable',await evaluate("document.getElementById('generate').disabled"),true);
 await browser.screenshot('planner-initial');
 await click('#courses input:not(:disabled)');
 await evaluate("document.querySelector('#completed input').focus()");await key(' ','Space',32);
 check(report.browser,'explicit unselected course retained after completion',await evaluate("document.querySelector('#courses input:not(:disabled)').checked"),false);
 check(report.browser,'completed keyboard focus retained',await evaluate("document.activeElement.matches('#completed input')"),true);
 await select('#year','2');await select('#semester','2');await click('#days input');
 for(const tab of ['assistant','faq','planner']){await click('#'+tab+'-tab');check(report.browser,'navigation '+tab,await evaluate(`!document.getElementById('${tab}').hidden`),true);}
 // Refresh resets local in-memory state; no persistence promise in README.
 await call('Page.reload',{ignoreCache:true});await wait("!document.getElementById('choose-degree').disabled");
 report.notes.push({refresh:await evaluate("({selectionVisible:!document.getElementById('degree-selection').hidden,plannerHidden:document.getElementById('planner-content').hidden,localStorageKeys:Object.keys(localStorage)})")});
 await select('#degree-program','bsc-software');await select('#degree-level','msc');
 check(report.browser,'dependent degree reset',await evaluate("[document.getElementById('degree-program').options.length,document.getElementById('degree-program').value.startsWith('msc-'),document.getElementById('degree-entry-year').value]"),[4,true,'2026-2027']);
 await select('#degree-program','msc-software');await click('#choose-degree');await wait("!document.getElementById('planner-content').hidden");
 check(report.browser,'MSc does not leak BSc course',await evaluate("document.getElementById('courses').textContent.includes('61741')"),false);
 await click('#change-degree');await select('#degree-level','bsc');await select('#degree-program','bsc-elec-math');await click('#choose-degree');await wait("!document.getElementById('planner-content').hidden");
 check(report.browser,'unsupported curriculum disclosed, no invented courses',await evaluate("[document.querySelectorAll('#completed input').length,document.getElementById('generate').disabled,document.getElementById('data-notice').textContent.length>0]"),[0,true,true]);
 await browser.screenshot('unavailable-curriculum-initial');await click('#change-degree');await select('#degree-program','bsc-software');
 for(const width of [360,390,430,768,1024,1280,1440]){
  await call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<600});
  for(const phase of ['selection','planner','assistant','faq']){
   if(phase==='planner'){await click('#choose-degree');await wait("!document.getElementById('planner-content').hidden");}
   if(['assistant','faq'].includes(phase))await click('#'+phase+'-tab');
   const m=await evaluate(`(()=>{let controls=[...document.querySelectorAll('button,select,input')].filter(e=>e.getClientRects().length);return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,clipped:controls.filter(e=>{let r=e.getBoundingClientRect();return r.left < -1 || r.right > innerWidth+1}).map(e=>e.id||e.type),font:getComputedStyle(document.body).fontFamily}})()`);
   report.layouts.push({phase,...m,pass:m.scrollWidth<=m.width&&!m.clipped.length});
   await browser.screenshot(phase+'-'+width);
  }
  await click('#planner-tab');await click('#change-degree');
 }
 // Native keyboard interactions above, focus indicator and accessibility labels.
 await evaluate("document.getElementById('degree-program').focus()");await key('Tab','Tab',9);await key('Tab','Tab',9);
 report.notes.push({focus:await evaluate("({id:document.activeElement.id,outline:getComputedStyle(document.activeElement).outline})")});
 const ax=await call('Accessibility.getFullAXTree');report.notes.push({comboboxNames:ax.nodes.filter(n=>!n.ignored&&n.role?.value==='combobox').map(n=>n.name?.value)});
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 check(report.browser,'reduced-motion preference exposed',await evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches"),true);
 // Failure/retry: synthetic transport only, actual browser UI.
 await browser.fault('/api/program-data');await click('#choose-degree');await wait("document.getElementById('degree-error').textContent.length>0");
 check(report.browser,'bundle failure leaves selection and enables retry',await evaluate("[document.getElementById('planner-content').hidden,!document.getElementById('choose-degree').disabled]"),[true,true]);
 await browser.screenshot('bundle-error');await call('Fetch.disable');await click('#choose-degree');await wait("!document.getElementById('planner-content').hidden");
 await browser.fault('/api/source-report');await browser.navigate();await sleep(500);
 check(report.browser,'optional report failure does not block onboarding',await evaluate("!document.getElementById('choose-degree').disabled"),true);
 await browser.screenshot('optional-report-error');await call('Fetch.disable');
 await browser.fault('/api/programs');await browser.navigate();await wait("document.getElementById('degree-error').textContent.length>0 || document.getElementById('global-error').textContent.length>0");
 check(report.browser,'registry failure disables continue',await evaluate("document.getElementById('choose-degree').disabled"),true);
 report.notes.push({registryRetryButton:await evaluate("({exists:!!document.getElementById('retry-data'),visible:!!document.getElementById('retry-data')?.getClientRects().length})")});
 await browser.screenshot('registry-error');await call('Fetch.disable');
 if(await evaluate("!!document.getElementById('retry-data')?.getClientRects().length")){await click('#retry-data');await wait("!document.getElementById('choose-degree').disabled");check(report.browser,'registry retry recovers',true,true);}
 check(report.browser,'no uncaught exceptions',report.exceptions.length,0);
}catch(e){report.fatal=e.stack;await browser?.screenshot('fatal').catch(()=>{});}
finally{
 await browser?.close();await new Promise(r=>server.close(r));
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n');
 const summary={api:report.api.length,apiFailed:report.api.filter(x=>!x.pass).length,browser:report.browser.length,browserFailed:report.browser.filter(x=>!x.pass).length,layouts:report.layouts.length,layoutFailed:report.layouts.filter(x=>!x.pass).length,exceptions:report.exceptions.length,fatal:report.fatal||null};
 console.log(JSON.stringify(summary));if(summary.apiFailed||summary.browserFailed||summary.layoutFailed||summary.fatal)process.exitCode=1;
}
