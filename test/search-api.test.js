import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createApplication} from '../server.js';
let base, calls=0;
const server=createApplication({search:async(question,kb,sources,scope)=>{calls++;return {mode:'test',scope,hasSoftwareCourses:kb.categories.some(c=>c.id==='courses'),question};}});
before(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;});
after(()=>new Promise(r=>server.close(r)));
const post=(body,extra={})=>fetch(base+'/api/search',{method:'POST',headers:{'Content-Type':'application/json',...extra},body:JSON.stringify(body)});
test('search uses server-selected knowledge and honors degree/year isolation',async()=>{
 const a=await (await post({question:'קורס 61741',programId:'bsc-software',entryYear:'2026-2027'})).json();assert.equal(a.hasSoftwareCourses,true);
 const b=await (await post({question:'קורס 61741',programId:'msc-software',entryYear:'2026-2027'})).json();assert.equal(b.hasSoftwareCourses,false);
 const c=await (await post({question:'טפסים'})).json();assert.equal(c.hasSoftwareCourses,false);assert.deepEqual(c.scope,{});
});
test('rejects arbitrary URLs, malformed scope, large input, and cross-origin requests before lookup',async()=>{
 const previous=calls;
 assert.equal((await post({question:'x',programId:'../../server',entryYear:'2026-2027'})).status,400);
 assert.equal((await post({question:'x'.repeat(1001)})).status,400);
 assert.equal((await post({question:'x'},{Origin:'https://example.org'})).status,403);
 assert.equal((await post({question:'x'},{Origin:'invalid'})).status,403);
 assert.equal((await post({question:'x'.repeat(9000)})).status,413);
 assert.equal((await fetch(base+'/api/search',{method:'POST',body:'plain'})).status,415);
 assert.equal(calls,previous);
});
