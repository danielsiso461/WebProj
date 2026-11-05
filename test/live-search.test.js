import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createLiveSearch,extractPassages,planSourceSearch} from '../lib/live-search.js';
const kb={categories:[{title:'Shared',id:'general',subcategories:[{title:'Forms',entries:[{id:'one',question:'טופס פטור',answer:'מידע מקומי בלבד',keywords:['פטור'],sourceIds:['forms'],academicYear:null,retrievedAt:'2026-11-05',verificationStatus:'verified'}]}]}]};
const sources=[{id:'forms',url:'https://w3.braude.ac.il/forms/'},{id:'curriculum-msc-software',url:'https://w3.braude.ac.il/shnaton-26-27/msc/#section-id-4',academicYear:'2026-2027'},{id:'program-msc-software',url:'https://w3.braude.ac.il/department/software/Msc-software/'}];
test('routes forms to the official index and retains scoped masters anchors',()=>{
 assert.equal(planSourceSearch('איפה טופס פטור?',kb,sources).urls[0],sources[0].url);
 assert.equal(planSourceSearch('קורס לתואר שלי',kb,sources,{programId:'msc-software',entryYear:'2026-2027'}).urls[0],sources[1].url);
});
test('retrieves once for simultaneous questions, keeps citations/time and does not fabricate passages',async()=>{
 let calls=0;const search=createLiveSearch({retrieve:async urls=>{calls++;return urls.map(url=>({url,title:'טפסים',status:'accessed',httpStatus:200,retrievedAt:'2026-11-05T10:00:00Z',text:'טופס בקשת פטור זמין כאן לעיון ובדיקה מול הגורם המוסמך.',links:[{title:'טופס פטור',url:'https://w3.braude.ac.il/official.docx'}]}));}});
 const [a,b]=await Promise.all([search('טופס פטור',kb,sources),search('בקשת פטור',kb,sources)]);
 assert.equal(calls,1);assert.equal(a.results[0].httpStatus,200);assert.ok(a.results[0].passages[0].includes('בקשת פטור'));assert.equal(b.cached,true);assert.ok(a.local.text.includes('מידע מקומי'));assert.equal(a.results[0].links.length,1);
 assert.deepEqual(extractPassages('מזג אוויר',{text:'טופס בקשת פטור זמין כאן לעיון ובדיקה מול הגורם המוסמך.'}),[]);
});
test('network failures preserve local FAQ and explicitly report failed verification',async()=>{
 const search=createLiveSearch({retrieve:async()=>{throw Error('offline');}});const result=await search('טופס פטור',kb,sources);assert.ok(result.local.entries.length);assert.equal(result.results[0].status,'unavailable');assert.equal(result.results[0].passages.length,0);
});
test('cache expires; newer evidence is fetched rather than relabeling old content',async()=>{
 let time=0,calls=0;const search=createLiveSearch({now:()=>time,retrieve:async urls=>{calls++;return urls.map(url=>({url,status:'accessed',text:''}));}});
 await search('טופס',kb,sources);time=599999;await search('טופס',kb,sources);assert.equal(calls,1);time=600001;await search('טופס',kb,sources);assert.equal(calls,2);
});

test('unknown course numbers never produce snippets about another course',()=>{assert.deepEqual(extractPassages('מה הדרישות לקורס 999999?',{text:'קורס 61741 — תכנית לימודים ותנאים לדוגמה בלבד, ללא הקוד המבוקש.'}),[]);});
