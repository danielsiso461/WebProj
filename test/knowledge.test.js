import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {combineKnowledge,checkProgramImport} from '../public/programs.js';
import {flattenFAQ,searchKnowledge,answerKnowledge} from '../public/knowledge.js';
import {validateData,conflicts} from '../public/core.js';
const read=async path=>JSON.parse(await readFile(new URL('../data/'+path,import.meta.url)));
const registry=await read('programs.json'),shared=await read('shared-knowledge.json'),sources=await read('sources.json');
const software=await read('programs/bsc-software/2026-2027.json');
test('all 15 officially listed programs have separate scoped datasets',async()=>{
 assert.equal(registry.programs.length,15);assert.equal(registry.programs.filter(p=>p.degreeLevel==='bsc').length,11);assert.equal(registry.programs.filter(p=>p.degreeLevel==='msc').length,4);
 for(const program of registry.programs)for(const year of program.entryYears){
  const bundle=await read(`programs/${program.id}/${year.year}.json`);
  assert.equal(bundle.programId,program.id);assert.equal(bundle.entryYear,year.year);
  validateData(bundle.academic);checkProgramImport(bundle.academic,program.id,year.year);
  assert.equal(bundle.knowledge.programId,program.id);assert.equal(bundle.knowledge.entryYear,year.year);
  assert.ok(bundle.knowledge.categories.length>0);assert.ok(program.sourceUrl.startsWith('https://w3.braude.ac.il/'));
  if(program.id!=='bsc-software'){assert.ok(bundle.academic.courses.every(c=>c.prerequisites===null));assert.equal(bundle.observed.sections.length,0);assert.ok(bundle.academic.courses.every(c=>!c.sourceUrl.includes('/bsc/software')));}
 }
});
test('shared FAQ contains no degree/year-specific academic records',()=>{
 assert.ok(flattenFAQ(shared).length>0);for(const e of flattenFAQ(shared))assert.equal(e.academicYear,null);
 assert.equal(flattenFAQ(shared).some(e=>e.id.startsWith('course-')),false);
});
test('merging and imports reject mismatched degrees and entry years',()=>{
 assert.throws(()=>combineKnowledge(shared,software.knowledge,'msc-software','2026-2027'));
 assert.throws(()=>combineKnowledge(shared,software.knowledge,'bsc-software','2025-2026'));
 assert.throws(()=>checkProgramImport(software.academic,'bsc-bio','2026-2027'));
 assert.throws(()=>checkProgramImport(software.academic,'bsc-software','2025-2026'));
 assert.ok(combineKnowledge(shared,software.knowledge,'bsc-software','2026-2027'));
});
test('source-based chat returns verified factual answers and official links',()=>{
 const kb=combineKnowledge(shared,software.knowledge,'bsc-software','2026-2027');
 const answer=answerKnowledge('איפה נמצא טופס בקשת פטור?',kb,sources);
 assert.match(answer.text,/15/);assert.ok(answer.sources.some(s=>s.id==='exemption'));
 assert.ok(searchKnowledge(kb,'61741').some(e=>e.id==='course-61741'));
 assert.equal(searchKnowledge(shared,'61741').length,0);
 assert.match(answerKnowledge('מתכון לפיצה',kb,sources).text,/לא נמצא/);
});
test('every FAQ entry cites known official sources and has provenance',async()=>{
 const ids=new Set(sources.map(s=>s.id));const all=[shared];
 for(const p of registry.programs)for(const y of p.entryYears)all.push((await read(`programs/${p.id}/${y.year}.json`)).knowledge);
 for(const kb of all)for(const e of flattenFAQ(kb)){
  assert.equal(e.verificationStatus,'verified');assert.match(e.retrievedAt,/^\d{4}-\d{2}-\d{2}$/);assert.ok(e.sourceIds.length);
  for(const id of e.sourceIds)assert.ok(ids.has(id),id);
 }
 for(const s of sources){const u=new URL(s.url);assert.equal(u.protocol,'https:');assert.ok(['w3.braude.ac.il','info.braude.ac.il','braude.ac.il'].includes(u.hostname));}
});
test('observed sections have valid source times and include actual conflicts',()=>{
 assert.equal(software.observed.sections.length,35);
 for(const s of software.observed.sections){assert.equal(s.registrationCompatibility,'unverified');assert.ok(s.meetings.length);for(const m of s.meetings){assert.ok(m.day>=0&&m.day<=5);assert.ok(m.start<m.end);}}
 assert.ok(software.observed.sections.some((a,i)=>software.observed.sections.slice(i+1).some(b=>conflicts(a.meetings,b.meetings))));
});
test('source report preserves exact HTTP failures and coverage limits',async()=>{
 const report=await read('source-report.json');assert.ok(report.records.some(r=>r.httpStatus===503));assert.ok(report.records.some(r=>r.httpStatus===200));assert.ok(report.missingDocuments.length);assert.ok(report.counts.attemptedPagesAndDocuments<=100);
});
