import {readFile} from 'node:fs/promises';
import http from 'node:http';
import assert from 'node:assert/strict';
import {createApplication} from '../server.js';
import {openBrowser,delay} from './browser-harness.js';
const faults={registry:false,report:false,slow:false,noYears:false,bundle:false};
const server=createApplication({readData:async file=>{
 if(file==='data/programs/bsc-software/2026-2027.json'&&faults.bundle)return 'invalid';
 if(file==='data/programs.json'&&faults.registry)return 'invalid';
 if(file==='data/source-report.json'&&faults.report)throw Error('Synthetic failure');
 if(file==='data/programs/bsc-software/2026-2027.json'&&faults.slow)await delay(400);
 const raw=await readFile(new URL('../'+file,import.meta.url),'utf8');
 if(file==='data/programs.json'&&faults.noYears){const r=JSON.parse(raw);r.programs[0].entryYears=[];return JSON.stringify(r);}return raw;
},search:async()=>({notice:'Browser transport fixture only',cached:false,results:[]})});
// Serve the actual repository files under a path prefix, as a file preview would.
const preview=http.createServer(async(req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 const relative=pathname.replace(/^\/repo\/WebProj\//,'');
 if(!/^public\/[a-z-]+\.(html|js|css)$/.test(relative)&&!/^data\/(?:[a-z-]+\/)*[a-z0-9.-]+\.json$/.test(relative)){res.writeHead(404);res.end('Not found');return;}
 try{const body=await readFile(new URL('../'+relative,import.meta.url));const type=relative.endsWith('.css')?'text/css':relative.endsWith('.js')?'text/javascript':relative.endsWith('.json')?'application/json':'text/html';res.writeHead(200,{'Content-Type':type});res.end(body);}catch{res.writeHead(404);res.end('Not found');}
});
let browser;
try{
 for(const s of [server,preview])await new Promise(r=>s.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 const staticBase='http://127.0.0.1:'+preview.address().port+'/repo/WebProj/public/index.html';
 browser=await openBrowser();const {evaluate,waitFor,click,select}=browser;
 const ready=()=>waitFor("document.querySelectorAll('#degree-program option[value]:not([value=\"\"])').length>0&&!document.getElementById('choose-degree').disabled");
 const enter=async()=>{await click('#choose-degree');await waitFor("!document.getElementById('planner-content').hidden");};
 const change=async()=>{await click('#change-degree');await waitFor("!document.getElementById('degree-selection').hidden");};
 await browser.navigate(base+'/public/index.html');await ready();
 assert.ok(await evaluate('document.styleSheets[0].cssRules.length>0'));assert.equal(await evaluate("getComputedStyle(document.body).marginTop"),'0px');
 assert.equal(await evaluate("document.querySelectorAll('#degree-program option').length"),11);
 await select('#degree-level','msc');await waitFor("document.querySelectorAll('#degree-program option').length===4");
 await select('#degree-program','msc-software');assert.equal(await evaluate("document.getElementById('degree-entry-year').value"),'2026-2027');await enter();
 assert.match(await evaluate("document.getElementById('active-degree-name').textContent"),/תואר שני/);assert.ok(!(await evaluate("document.getElementById('courses').textContent")).includes('61741'));
 await change();await select('#degree-level','bsc');await select('#degree-program','bsc-software');await enter();
 assert.match(await evaluate("document.getElementById('courses').textContent"),/61741/);
 // A student's explicit course choice survives changing completed-course checkboxes.
 await click('#courses input:not(:disabled)');
 const unchecked=await evaluate("document.querySelector('#courses input:not(:disabled)').checked");assert.equal(unchecked,false);
 await click('#completed input');assert.equal(await evaluate("document.querySelector('#courses input:not(:disabled)').checked"),false);
 await change();faults.slow=true;await select('#degree-program','bsc-software');await click('#choose-degree');
 await waitFor("document.getElementById('choose-degree').disabled");assert.equal(await evaluate("[...document.querySelectorAll('#degree-form select')].every(e=>!e.disabled)"),true);
 await select('#degree-level','msc');
 assert.match(await evaluate("document.getElementById('degree-load-status').textContent"),/בוטלה/);
 assert.equal(await evaluate("document.getElementById('degree-form').getAttribute('aria-busy')"),'false');
 assert.equal(await evaluate("document.getElementById('choose-degree').disabled"),false);
 assert.equal(await evaluate("document.activeElement.id"),'degree-program');
 await delay(500);
 assert.equal(await evaluate("document.getElementById('planner-content').hidden"),true);assert.equal(await evaluate("document.getElementById('degree-level').value"),'msc');faults.slow=false;
 await select('#degree-program','msc-software');await enter();await change();
 faults.bundle=true;await select('#degree-level','bsc');await select('#degree-program','bsc-software');await click('#choose-degree');await waitFor("document.getElementById('degree-error').textContent.includes('לנסות שוב')");assert.equal(await evaluate("document.getElementById('planner-content').hidden"),true);assert.equal(await evaluate("document.getElementById('choose-degree').disabled"),false);faults.bundle=false;await enter();await change();
 // Optional reports must not block selection; required failures must be retryable.
 faults.report=true;await browser.navigate(base);await ready();await waitFor("document.getElementById('global-error').textContent.includes('דוח המקורות')");await enter();assert.equal(await evaluate("document.getElementById('planner-content').hidden"),false);faults.report=false;
 faults.registry=true;await browser.navigate(base);await waitFor("!document.getElementById('retry-data').hidden");assert.equal(await evaluate("document.getElementById('choose-degree').disabled"),true);
 faults.registry=false;await click('#retry-data');await ready();
 faults.noYears=true;await browser.navigate(base);await waitFor("document.getElementById('degree-program').disabled===false");assert.equal(await evaluate("document.getElementById('degree-entry-year').disabled"),true);assert.equal(await evaluate("document.getElementById('choose-degree').disabled"),true);
 await select('#degree-program','bsc-software');await enter();faults.noYears=false;
 await browser.navigate(staticBase);await ready();assert.ok(await evaluate('document.styleSheets[0].cssRules.length>0'));
 await select('#degree-program','bsc-software');await enter();assert.match(await evaluate("document.getElementById('courses').textContent"),/61741/);
 await waitFor("document.documentElement.dataset.dataState!=='loading'");await click('#assistant-tab');await click('[data-question]');await waitFor("document.querySelector('.live-search')?.textContent.includes('תצוגה מקובצי נתונים')");assert.match(await evaluate("document.getElementById('messages').textContent"),/מאגר הטפסים/);
 await browser.call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);
 assert.deepEqual(browser.errors,[]);console.log('Functionality browser checks passed: native dropdowns, dependent options, navigation, cancelled stale requests, selection persistence, retry, missing years, optional failure, root/public/static paths and local FAQ.');
}catch(error){await browser?.screenshot('/tmp/academic-functionality-failure.png');throw error;}
finally{await browser?.close();await Promise.all([server,preview].map(s=>new Promise(r=>s.close(r))));}
