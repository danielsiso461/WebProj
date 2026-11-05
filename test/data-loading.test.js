import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createApplication} from '../server.js';
import {validateRegistry,validateProgramBundle} from '../public/data-validation.js';
const fixture=async file=>JSON.parse(await readFile(new URL('../data/'+file,import.meta.url),'utf8'));
test('rejects duplicate/invalid dependent options and cross-program bundles',async()=>{
 const registry=await fixture('programs.json');validateRegistry(registry);
 for(const change of [r=>r.programs.push(r.programs[0]),r=>r.programs[0].entryYears.push(r.programs[0].entryYears[0]),r=>r.programs[0].degreeLevel='unknown',r=>r.programs[0].sourceUrl='javascript:alert(1)']){const r=structuredClone(registry);change(r);assert.throws(()=>validateRegistry(r));}
 const bundle=await fixture('programs/bsc-software/2026-2027.json');assert.throws(()=>validateProgramBundle(bundle,'msc-software','2026-2027'));assert.throws(()=>validateProgramBundle(bundle,'bsc-software','2025-2026'));
});
test('optional malformed knowledge/meetings cannot break valid academic navigation',async()=>{
 const bundle=await fixture('programs/bsc-software/2026-2027.json');bundle.knowledge.categories=null;bundle.observed.sections[0].meetings[0].end='25:00';
 const result=validateProgramBundle(bundle,'bsc-software','2026-2027');assert.equal(result.academic.courses.length,44);assert.equal(result.knowledge.categories.length,0);assert.equal(result.observed.sections.length,0);assert.equal(result.warnings.length,2);
});
let base;const failures=new Set();const server=createApplication({readData:async file=>{
 if(failures.has(file))return 'invalid JSON';return readFile(new URL('../'+file,import.meta.url),'utf8');
}});
before(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;});
after(()=>new Promise(r=>server.close(r)));
test('all supported HTML entry points load CSS and the complete JS import graph',async()=>{
 for(const prefix of ['','/public']){
  const page=await fetch(base+prefix+'/index.html');assert.equal(page.status,200);assert.match(await page.text(),/href="\.\/style.css"/);
  for(const name of ['style.css','app.js','bootstrap.js','api-client.js','data-validation.js','core.js','planning.js','programs.js','knowledge.js']){
   const r=await fetch(base+prefix+'/'+name);assert.equal(r.status,200,prefix+'/'+name);assert.match(r.headers.get('content-type'),name.endsWith('.css')?/^text\/css/:/^text\/javascript/);
  }
 }
});
test('invalid registry/bundle yields JSON errors and recovers after data is restored',async()=>{
 failures.add('data/programs.json');let r=await fetch(base+'/api/programs');assert.equal(r.status,500);assert.ok((await r.json()).error);failures.clear();assert.equal((await fetch(base+'/api/programs')).status,200);
 failures.add('data/programs/bsc-software/2026-2027.json');r=await fetch(base+'/api/program-data?program=bsc-software&year=2026-2027');assert.equal(r.status,500);assert.ok((await r.json()).error);failures.clear();assert.equal((await fetch(base+'/api/program-data?program=bsc-software&year=2026-2027')).status,200);
});
