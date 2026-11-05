import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planningAvailability,validatePlanningConfig} from '../public/planning.js';
import {generateSchedules} from '../public/core.js';
const url='https://w3.braude.ac.il/links/';
const data=()=>({schemaVersion:1,programId:'test-program',curriculumYear:'2026-2027',status:'verified',sourceUrl:url,verifiedAt:'2026-10-01',timetable:{status:'verified',academicYear:'2026-2027',semester:1,sourceUrl:url,validFrom:'2026-10-01',validUntil:'2026-12-31'},courses:[{id:'TEST',name:'Test fixture only',year:1,semester:1,prerequisites:[],groups:[{id:'TEST-GROUP',sourceUrl:url,verifiedAt:'2026-10-01',meetings:[{day:0,start:'09:00',end:'10:00'}]}],sourceUrl:url}]});
const config=()=>({schemaVersion:1,timezone:'Asia/Jerusalem',windows:[{programId:'test-program',entryYear:'2026-2027',academicYear:'2026-2027',semester:1,status:'verified',sourceUrl:url,verifiedAt:'2026-10-01T10:00:00+03:00',planningOpensAt:'2026-11-01T10:00:00+02:00',planningClosesAt:'2026-11-10T10:00:00+02:00',registrationOpensAt:'2026-11-10T10:00:00+02:00'}]});
const options={year:1,semester:1,academicYear:'2026-2027',completed:[],days:[0],selected:['TEST']};
test('actual planning opens only before verified registration and with current complete groups',()=>{
 const d=data(),c=config();assert.equal(planningAvailability(d,options,c,'2026-11-01T07:59:59Z').enabled,false);
 assert.equal(planningAvailability(d,options,c,'2026-11-01T08:00:00Z').enabled,true);
 assert.equal(planningAvailability(d,options,c,'2026-11-10T08:00:00Z').enabled,false);
 assert.equal(generateSchedules(d,{...options,planningConfig:c},'2026-11-05T09:00:00Z').schedules.length,1);
 assert.equal(generateSchedules(d,{...options,planningConfig:c},'2026-11-10T08:00:00Z').schedules.length,0);
});
test('missing registration, other semesters/years/programs and missing hours keep only planning closed',()=>{
 const c=config();assert.equal(planningAvailability(data(),options,{...c,windows:[]}).enabled,false);
 for(const change of [d=>d.programId='other',d=>d.curriculumYear='2025-2026',d=>d.timetable.semester=2,d=>d.timetable.status='unavailable',d=>d.courses[0].groups=[],d=>d.timetable.validUntil='2026-11-01']){
  const d=data();change(d);assert.equal(planningAvailability(d,options,c,'2026-11-05T09:00:00Z').enabled,false);
 }
 assert.equal(generateSchedules(data(),options,'2026-11-05').schedules.length,0);
});
test('malformed/unverified dates cannot open a real planning window',()=>{
 for(const change of [c=>c.windows[0].status='unavailable',c=>c.windows[0].sourceUrl='https://example.org/',c=>c.windows[0].registrationOpensAt='2026-11-10',c=>c.windows[0].planningClosesAt='2026-12-01T10:00:00+02:00',c=>c.windows.push(c.windows[0])]){const c=config();change(c);assert.throws(()=>validatePlanningConfig(c));}
});
test('explicit demo files remain an exercise without posing as an actual registration window',()=>{
 const d=data();d.timetable.status='demonstration';const gate=planningAvailability(d,options,{schemaVersion:1,timezone:'Asia/Jerusalem',windows:[]});assert.equal(gate.mode,'demonstration');assert.equal(gate.enabled,true);
});
