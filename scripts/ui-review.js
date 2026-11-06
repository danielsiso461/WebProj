// Browser presentation review. Fixtures affect test transport only, never saved academic data.
// node scripts/ui-review.js [--baseline]; UI_REVIEW_OUTPUT overrides the screenshot directory.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createApplication} from '../server.js';

const baseline=process.argv.includes('--baseline');
const widths=[360,390,430,768,1024,1280,1440];
const output=process.env.UI_REVIEW_OUTPUT||path.resolve('..','artifacts','academic-planner-refinement',baseline?'before':'after');
const server=createApplication({search:async()=>({cached:false,notice:'Synthetic browser transport fixture; not a live college-source verification.',results:[{url:'https://w3.braude.ac.il/forms/',title:'מקור לבדיקת הממשק',status:'accessed',httpStatus:200,retrievedAt:'2026-11-05T10:00:00Z',passages:['קטע סינתטי לבדיקת הצגת מקורות בלבד.'],links:[]}]})});
const profile=await mkdtemp(path.join(tmpdir(),'braude-ui-review-'));
const screenshots=[],checks=[],exceptions=[],consoleErrors=[],resources=[];
let contrasts=[];
let chrome,ws,sequence=0,pausedRequest,onPause;
const pending=new Map();
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const call=(method,params={})=>new Promise((resolve,reject)=>{
 const id=++sequence;
 const timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout: '+method));},15000);
 pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));
});
const evaluate=async expression=>{
 const value=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
 if(value.exceptionDetails)throw Error(JSON.stringify(value.exceptionDetails));
 return value.result.value;
};
const wait=async(expression,label)=>{
 for(let i=0;i<200;i++){if(await evaluate(expression))return;await delay(50);}
 throw Error('Timed out waiting for '+label);
};
const key=async(keyName,code,keyCode,extra={})=>{
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:keyName,code,windowsVirtualKeyCode:keyCode,...extra});
 await call('Input.dispatchKeyEvent',{type:'keyUp',key:keyName,code,windowsVirtualKeyCode:keyCode,...extra});
};
const viewport=async width=>call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:width<600});
const screenshot=async name=>{
 await evaluate('window.scrollTo(0,0)');
 const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});
 const file=path.join(output,name+'.png');await writeFile(file,Buffer.from(shot.data,'base64'));screenshots.push(file);
};
const layout=async(label)=>{
 const result=await evaluate(`(()=>{
  const visible=e=>e.getClientRects().length>0;
  const controls=[...document.querySelectorAll('select,input:not([type=checkbox]),button')].filter(visible);
  return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,clipped:controls.filter(e=>{const r=e.getBoundingClientRect();return r.left < -1 || r.right > innerWidth+1;}).map(e=>e.id||e.type),smallTargets:controls.filter(e=>e.getBoundingClientRect().height<40).map(e=>e.id||e.type)};
 })()`);
 assert.ok(result.scrollWidth<=result.width,label+' document overflow: '+JSON.stringify(result));
 assert.deepEqual(result.clipped,[],label+' clipped controls');
 if(!baseline)assert.deepEqual(result.smallTargets,[],label+' small controls');
 checks.push({panel:label,...result});
};
const choose=async()=>{
 await evaluate("document.getElementById('degree-level').value='bsc';document.getElementById('degree-level').dispatchEvent(new Event('change'));document.getElementById('degree-program').value='bsc-software';document.getElementById('degree-program').dispatchEvent(new Event('change'));document.getElementById('degree-form').requestSubmit()");
 await wait("!document.getElementById('planner-content').hidden",'software selection');
};
const intercept=async(pattern,handler)=>{
 onPause=handler;
 await call('Fetch.enable',{patterns:[{urlPattern:pattern,requestStage:'Request'}]});
};
const stopIntercept=async()=>{onPause=undefined;await call('Fetch.disable');};
try{
 await mkdir(output,{recursive:true});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const base='http://127.0.0.1:'+server.address().port;
 chrome=spawn(process.env.CHROMIUM||'chromium',['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
 chrome.on('error',error=>console.error(error.message));
 let port;
 for(let i=0;i<100;i++){try{port=(await readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];break;}catch{await delay(100);}}
 assert.ok(port,'Chromium debugging endpoint starts');
 const targets=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(targets[0].webSocketDebuggerUrl);await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=event=>{
  const message=JSON.parse(event.data);
  if(message.id&&pending.has(message.id)){const task=pending.get(message.id);clearTimeout(task.timer);pending.delete(message.id);message.error?task.reject(Error(message.error.message)):task.resolve(message.result);}
  if(message.method==='Runtime.exceptionThrown')exceptions.push(message.params.exceptionDetails.text);
  if(message.method==='Runtime.consoleAPICalled'&&message.params.type==='error')consoleErrors.push(message.params.args.map(x=>x.value||x.description).join(' '));
  if(message.method==='Network.responseReceived')resources.push({url:message.params.response.url,status:message.params.response.status});
  if(message.method==='Fetch.requestPaused'){pausedRequest=message.params;void (onPause?onPause(message.params):call('Fetch.continueRequest',{requestId:message.params.requestId})).catch(error=>exceptions.push(error.message));}
 };
 await call('Page.enable');await call('Runtime.enable');await call('Network.enable');
 // Stable captures also verify the OS reduced-motion preference is supported.
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await viewport(1440);await call('Page.navigate',{url:base});
 await wait("document.querySelectorAll('#degree-program option').length>0",'registry options');
 assert.equal(await evaluate('document.documentElement.lang'),'he');
 assert.equal(await evaluate('document.documentElement.dir'),'rtl');
 assert.equal(await evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches"),true);
 assert.equal(await evaluate("document.styleSheets.length>0 && getComputedStyle(document.querySelector('.degree-fields')).display==='grid'"),true,'stylesheet rendered');
 assert.equal(await evaluate("[...document.querySelectorAll('#degree-form select')].every(e=>e.labels.length>0)"),true,'native degree controls labelled');
 if(!baseline){
  const tree=await call('Accessibility.getFullAXTree');
  const names=tree.nodes.filter(node=>!node.ignored&&node.role?.value==='combobox').map(node=>node.name?.value);
  for(const name of ['סוג תואר','תכנית לימודים','שנת כניסה / שנתון'])assert.ok(names.includes(name),'accessible native select name: '+name);
  checks.push({accessibleSelectNames:names});
  contrasts=await evaluate(`(()=>{
   const styles=getComputedStyle(document.documentElement);
   const token=name=>styles.getPropertyValue('--'+name).trim();
   const luminance=color=>{
    if(/^#[0-9a-f]{3}$/i.test(color))color='#'+color.slice(1).split('').map(c=>c+c).join('');
    const rgb=color.startsWith('#')?color.slice(1).match(/../g).map(v=>parseInt(v,16)):color.match(/[\\d.]+/g).slice(0,3).map(Number);
    const values=rgb.map(v=>{const c=v/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;});
    return values[0]*.2126+values[1]*.7152+values[2]*.0722;
   };
   return [['ink','surface',4.5],['muted','surface',4.5],['muted','canvas',4.5],['accent','surface',4.5],['accent','accent-soft',4.5],['warning-ink','warning-bg',4.5],['error','error-bg',4.5],['control-border','surface',3],['focus','surface',3]].map(([foreground,background,minimum])=>{
    const a=luminance(token(foreground)),b=luminance(token(background));
    return {foreground,background,minimum,ratio:Number(((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toFixed(2))};
   });
  })()`);
  for(const pair of contrasts)assert.ok(pair.ratio>=pair.minimum,'contrast '+JSON.stringify(pair));
 }
 assert.equal(await evaluate("document.getElementById('global-error').textContent"),'');
 await evaluate('document.activeElement.blur()');await key('Tab','Tab',9);
 assert.equal(await evaluate("document.activeElement.classList.contains('skip-link')"),true,'skip link is first keyboard stop');
 await key('Enter','Enter',13);
 assert.equal(await evaluate('document.activeElement.id'),'main-content','skip link focuses main');
 await evaluate("document.getElementById('degree-level').focus()");await key('End','End',35);
 assert.equal(await evaluate("document.getElementById('degree-level').value"),'msc','native select keyboard choice');
 await evaluate("document.getElementById('degree-level').value='bsc';document.getElementById('degree-level').dispatchEvent(new Event('change'))");
 await evaluate("document.getElementById('degree-program').focus()");await key('ArrowDown','ArrowDown',40,{modifiers:1});
 await key('Escape','Escape',27);
 await screenshot('native-select-focus');
 if(!baseline){
  assert.equal(await evaluate("getComputedStyle(document.getElementById('degree-program')).outlineStyle!=='none' && parseFloat(getComputedStyle(document.getElementById('degree-program')).outlineWidth)>=2"),true,'keyboard focus indicator visible on native select');
 }
 await evaluate('document.activeElement.blur()');
 for(const width of widths){await viewport(width);await layout('selection-'+width);await screenshot('selection-'+width);}
 await choose();
 if(!baseline)assert.equal(await evaluate('document.activeElement.id'),'planner-heading','selection moves focus to revealed heading');
 assert.equal(await evaluate("document.getElementById('generate').disabled"),true,'unavailable registration remains disabled');
 assert.match(await evaluate("document.getElementById('planning-status').textContent"),/מועד רישום/);
 for(const width of widths){
  await viewport(width);
  for(const panel of ['planner','assistant','faq']){
   await evaluate(`document.getElementById('${panel}-tab').click()`);
   await layout(panel+'-'+width);await screenshot(panel+'-'+width);
  }
 }
 await viewport(390);
 await evaluate("document.getElementById('planner-tab').click();document.querySelector('#completed input').focus()");
 await key(' ','Space',32);
 const checkboxFocus=await evaluate("document.activeElement.matches('#completed input') && document.activeElement.checked");
 if(!baseline)assert.equal(checkboxFocus,true,'completed-course rerender preserves keyboard focus');
 checks.push({completedCheckboxRetainsFocus:checkboxFocus});
 if(!baseline){
  await evaluate("document.getElementById('import').closest('details').open=true");
  await layout('source-import-open-390');await screenshot('source-import-open-390');
  await evaluate("document.getElementById('import').closest('details').open=false");
 }
 await evaluate("document.getElementById('assistant-tab').click();document.querySelector('[data-question]').click()");
 await wait("document.querySelectorAll('.live-result').length>0",'fixture-sourced chat response');
 assert.match(await evaluate("document.querySelector('.live-result').textContent"),/HTTP 200/);
 await layout('chat-response-390');await screenshot('chat-response-390');
 await evaluate("document.getElementById('faq-tab').click();document.getElementById('faq-search').value='61741';document.getElementById('faq-search').dispatchEvent(new Event('input'))");
 assert.match(await evaluate("document.getElementById('faq-tree').textContent"),/מבוא למדעי המחשב/);
 await layout('faq-search-390');await screenshot('faq-search-390');
 if(!baseline){
  await evaluate("document.getElementById('planner-tab').click();document.getElementById('change-degree').click()");
  assert.equal(await evaluate('document.activeElement.id'),'degree-heading','change degree restores heading focus');
  // Select the actual longest listed program through the native control. The
  // complete selected name must remain readable even when the control truncates.
  const longest=await evaluate("[...document.getElementById('degree-program').options].map((option,index)=>({value:option.value,index,length:option.textContent.length})).sort((a,b)=>b.length-a.length)[0]");
  await evaluate("document.getElementById('degree-program').focus()");await key('Home','Home',36);
  for(let index=0;index<longest.index;index++)await key('ArrowDown','ArrowDown',40);
  assert.equal(await evaluate("document.getElementById('degree-program').value"),longest.value);
  assert.equal(await evaluate("document.getElementById('degree-program-name').textContent.trim()===document.getElementById('degree-program').selectedOptions[0].textContent.trim()"),true,'long selected program has a readable full-name helper');
  for(const width of [360,768,1024]){await viewport(width);await layout('long-program-'+width);await screenshot('long-program-'+width);}
  await viewport(390);
  pausedRequest=undefined;
  await intercept('*api/program-data*',async()=>{});
  await evaluate("document.getElementById('degree-form').requestSubmit()");
  for(let i=0;i<200&&!pausedRequest;i++)await delay(50);
  assert.ok(pausedRequest,'program request intercepted');
  assert.equal(await evaluate("document.getElementById('degree-form').getAttribute('aria-busy')"),'true','busy state announced');
  assert.equal(await evaluate("document.getElementById('degree-load-status').closest('[aria-busy=true]')===null"),true,'loading status is outside busy region');
  // Integration policy: editable choices cancel obsolete requests; submission waits.
  assert.equal(await evaluate("[...document.querySelectorAll('#degree-form select')].every(e=>!e.disabled)"),true,'selection controls remain keyboard accessible while loading');
  assert.equal(await evaluate("document.getElementById('choose-degree').disabled"),true,'submission blocked while loading');
  assert.match(await evaluate("document.getElementById('degree-load-status').textContent"),/לבטל/,'loading status explains cancellation');
  await screenshot('selection-loading-390');
  await call('Fetch.fulfillRequest',{requestId:pausedRequest.requestId,responseCode:503,responseHeaders:[{name:'Content-Type',value:'application/json'}],body:Buffer.from(JSON.stringify({error:'Synthetic browser failure fixture'})).toString('base64')});
  await wait("document.getElementById('degree-error').textContent.length>0",'inline fetch error');
  assert.equal(await evaluate("document.getElementById('degree-error').getAttribute('role')"),'alert');
  assert.equal(await evaluate('document.activeElement.id'),'degree-error','failed request focuses inline error');
  assert.equal(await evaluate("document.getElementById('choose-degree').disabled"),false,'retry enabled after request failure');
  assert.equal(await evaluate("[...document.querySelectorAll('#degree-form select')].every(e=>e.getAttribute('aria-invalid')!=='true')"),true,'transport failure does not invalidate valid choices');
  await screenshot('selection-error-390');await stopIntercept();
  await evaluate("document.getElementById('degree-entry-year').dispatchEvent(new Event('change'))");
  assert.equal(await evaluate("document.getElementById('degree-error').textContent"),'','changing a field clears stale retrieval alert');
  await evaluate("document.getElementById('degree-program').value='bsc-elec-math';document.getElementById('degree-program').dispatchEvent(new Event('change'))");
  await evaluate("document.getElementById('degree-form').requestSubmit()");
  await wait("!document.getElementById('planner-content').hidden",'long program selection succeeds');
  assert.equal(await evaluate("document.querySelectorAll('#completed input').length"),0,'unavailable long program contains no invented courses');
  assert.equal(await evaluate("document.getElementById('generate').disabled"),true,'unavailable program cannot generate schedules');
  await layout('unavailable-program-390');await screenshot('unavailable-program-390');
  await evaluate("document.getElementById('faq-tab').click();document.getElementById('faq-search').value='';document.getElementById('faq-search').dispatchEvent(new Event('input'))");
  assert.equal(await evaluate("!document.getElementById('faq').hidden&&document.querySelectorAll('#faq-tree details').length>0"),true,'general FAQ remains available for an unavailable curriculum');
  await evaluate("document.getElementById('planner-tab').click()");
  await evaluate("document.getElementById('change-degree').click()");
  pausedRequest=undefined;
  await intercept('*api/programs',async()=>{});
  await call('Page.reload',{ignoreCache:true});
  for(let i=0;i<200&&!pausedRequest;i++)await delay(50);
  assert.ok(pausedRequest,'registry request intercepted');
  assert.equal(await evaluate("document.getElementById('degree-form').getAttribute('aria-busy')"),'true');
  assert.equal(await evaluate("document.getElementById('degree-load-status').closest('[aria-busy=true]')===null"),true,'startup status is outside busy region');
  assert.equal(await evaluate("[...document.querySelectorAll('#degree-form select,#choose-degree')].every(e=>e.disabled)"),true,'initial empty controls cannot be selected');
  await screenshot('registry-loading-390');
  await call('Fetch.fulfillRequest',{requestId:pausedRequest.requestId,responseCode:503,responseHeaders:[{name:'Content-Type',value:'application/json'}],body:Buffer.from(JSON.stringify({error:'Synthetic registry failure fixture'})).toString('base64')});
  await wait("document.getElementById('global-error').textContent.length>0",'startup error');
  assert.equal(await evaluate("[...document.querySelectorAll('#degree-form select,#choose-degree')].every(e=>e.disabled)"),true,'startup failure leaves unavailable controls disabled');
  await screenshot('registry-error-390');await stopIntercept();
 }
 for(const asset of ['/style.css','/app.js','/core.js','/knowledge.js','/programs.js','/planning.js'])assert.ok(resources.some(r=>new URL(r.url).pathname===asset&&r.status===200),'resource loaded '+asset);
 assert.deepEqual(exceptions,[],'no uncaught browser exceptions');assert.deepEqual(consoleErrors,[],'no console.error calls');
 const report={mode:baseline?'baseline':'final',widths,checks,contrasts,screenshots,uncaughtExceptions:exceptions,consoleErrors,notes:['Search results and the error/loading captures use explicit test transport fixtures.','Native dropdown keyboard selection was exercised; headless screenshots do not capture the browser-owned popup menu layer.','No live college-source requests, full WCAG audit, or non-Chromium browser coverage claimed.']};
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({mode:report.mode,widths,screenshots:screenshots.length,checks:checks.length,layoutChecks:checks.filter(check=>'width' in check).length,contrastChecks:contrasts.length,uncaughtExceptions:exceptions.length,consoleErrors:consoleErrors.length,output}));
}finally{
 onPause=undefined;ws?.close();chrome?.kill('SIGTERM');
 if(server.listening)await new Promise(resolve=>server.close(resolve));
 await delay(200);await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100});
}
