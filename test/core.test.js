import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateData,recommend,conflicts,generateSchedules,answer} from '../public/core.js';
// Entirely synthetic engine fixtures; never shipped as college academic data.
const url='https://example.org/test-fixture';
const group=(id,day,start,end)=>({id,sourceUrl:url,verifiedAt:'2026-01-01',meetings:[{day,start,end}]});
const course=(id,groups,prerequisites=[])=>({id,name:'Synthetic '+id,year:1,semester:1,sourceUrl:url,prerequisites,groups});
const fixture=()=>({schemaVersion:1,curriculumYear:'2026-2027',status:'verified',sourceUrl:url,verifiedAt:'2026-01-01',timetable:{status:'demonstration',academicYear:'2026-2027',semester:1,sourceUrl:url,validFrom:'2026-01-01',validUntil:'2026-12-31'},courses:[course('TEST-A',[group('a1',0,'09:00','10:00'),group('a2',1,'09:00','10:00')]),course('TEST-B',[group('b1',0,'09:30','11:00')]),course('TEST-C',[],['TEST-A'])]});
const opts={year:1,semester:1,completed:[],days:[0,1],selected:['TEST-A','TEST-B']};
test('distributed curriculum contains verified courses but no invented registration bundles',async()=>{const d=validateData(JSON.parse(await readFile(new URL('../data/academic.json',import.meta.url))));assert.equal(d.status,'verified');assert.equal(d.courses.length,44);assert.equal(d.courses.find(c=>c.id==='61741').credits,4);assert.ok(d.courses.every(c=>c.groups.length===0));assert.match(generateSchedules(d,opts).error,/אין נתוני/);});
test('prerequisites and completed courses affect recommendations',()=>{assert.equal(recommend(fixture(),opts)[2].eligible,false);const r=recommend(fixture(),{...opts,completed:['TEST-A']});assert.equal(r.length,2);assert.equal(r.find(c=>c.id==='TEST-C').eligible,true);});
test('unknown prerequisites block selection',()=>{const d=fixture();d.courses[0].prerequisites=null;assert.match(generateSchedules(d,opts,'2026-11-05').error,/דרישות קדם/);});
test('overlap detected, adjacent intervals allowed, days separated',()=>{const a=[{day:0,start:'09:00',end:'10:00'}];assert.ok(conflicts(a,[{day:0,start:'09:30',end:'11:00'}]));assert.ok(!conflicts(a,[{day:0,start:'10:00',end:'11:00'}]));assert.ok(!conflicts(a,[{day:1,start:'09:00',end:'10:00'}]));});
test('search chooses the non-conflicting alternative and labels demo',()=>{const r=generateSchedules(fixture(),opts,'2026-11-05');assert.equal(r.schedules.length,1);assert.equal(r.schedules[0][0].id,'a2');assert.equal(r.demonstration,true);});
test('preferred days can make a complete schedule impossible',()=>{assert.equal(generateSchedules(fixture(),{...opts,days:[0]},'2026-11-05').schedules.length,0);});
test('outdated and future terms cannot generate schedules',()=>{for(const date of ['2025-12-31','2027-01-01'])assert.match(generateSchedules(fixture(),opts,date).error,/בתוקף/);});
test('unknown selected course, empty selection and missing groups fail explicitly',()=>{for(const selected of [[],['unknown'],['TEST-C']])assert.equal(generateSchedules(fixture(),{...opts,selected},'2026-11-05').schedules.length,0);});
test('invalid source URLs, duplicate courses and invalid times rejected',()=>{for(const change of [d=>d.sourceUrl='javascript:alert(1)',d=>d.courses.push(d.courses[0]),d=>d.courses[0].groups[0].meetings[0].end='25:00',d=>d.courses[0].prerequisites=['missing'],d=>d.courses[0].groups[0].meetings=[]]){const d=fixture();change(d);assert.throws(()=>validateData(d));}});
test('QA uses supplied links, acknowledges inaccessible sources and handles unknowns',async()=>{const sources=JSON.parse(await readFile(new URL('../data/sources.json',import.meta.url)));const r=answer('איפה מוצאים טפסים?',sources);assert.equal(r.sources[0].id,'forms');assert.match(r.text,/שנבדקו/);assert.match(answer('מה מזג האוויר?',sources).text,/לא נמצא/);assert.equal(answer('',sources).sources.length,0);});
test('search returns several alternatives when possible',()=>{const d=fixture();d.courses=d.courses.slice(0,1);assert.equal(generateSchedules(d,{...opts,selected:['TEST-A']},'2026-11-05').schedules.length,2);});

test('timetable from another semester is rejected',()=>{assert.match(generateSchedules(fixture(),{...opts,semester:2},'2026-11-05').error,/לסמסטר/);});

test('corequisites must be completed or included in schedule selection',()=>{
 const d=fixture();d.courses[0].corequisites=['TEST-B'];
 assert.match(generateSchedules(d,{...opts,selected:['TEST-A']},'2026-11-05').error,/צמודים/);
 assert.equal(generateSchedules(d,opts,'2026-11-05').schedules.length,1);
 assert.equal(generateSchedules(d,{...opts,selected:['TEST-A'],completed:['TEST-B']},'2026-11-05').schedules.length,2);
});
