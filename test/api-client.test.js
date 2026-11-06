import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDataClient} from '../public/api-client.js';
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
test('API paths follow root and mounted entry points',async()=>{
 for(const [moduleUrl,expected] of [['https://site.example/api-client.js','https://site.example/api/programs'],['https://site.example/WebProj/api-client.js','https://site.example/WebProj/api/programs'],['https://site.example/WebProj/public/api-client.js','https://site.example/WebProj/api/programs']]){
  let requested;const client=createDataClient({moduleUrl,fetchImpl:async url=>{requested=url;return json({programs:[]});}});
  await client.catalog();assert.equal(requested,expected);assert.equal(client.mode,'api');
 }
});
test('repository preview loads adjacent real JSON after an absent API, without repeated API failures',async()=>{
 const requests=[];const client=createDataClient({moduleUrl:'https://site.example/WebProj/public/api-client.js',fetchImpl:async url=>{requests.push(url);return url.includes('/api/')?json({},404):json({ok:true});}});
 await client.catalog();await client.sources();await client.bundle('msc-software','2026-2027');
 assert.equal(client.mode,'static');assert.deepEqual(requests,['https://site.example/WebProj/api/programs','https://site.example/WebProj/data/programs.json','https://site.example/WebProj/data/sources.json','https://site.example/WebProj/data/programs/msc-software/2026-2027.json']);
 await assert.rejects(async()=>client.search({question:'טפסים'}),/דורש הפעלת שרת/);
});
test('does not mask backend failures or invalid JSON with stale static data',async()=>{
 for(const response of [json({},500),new Response('{',{headers:{'Content-Type':'application/json'}})]){
  let requests=0;const client=createDataClient({moduleUrl:'https://site.example/api-client.js',fetchImpl:async()=>{requests++;return response;}});
  await assert.rejects(()=>client.catalog());assert.equal(requests,1);assert.equal(client.mode,'api');
 }
});
test('rejects arbitrary bundle paths and honors cancellation',async()=>{
 const client=createDataClient({moduleUrl:'https://site.example/api-client.js',fetchImpl:async(url,{signal})=>{signal.throwIfAborted();return json({});}});
 assert.throws(()=>client.bundle('../../server','2026-2027'));
 const controller=new AbortController();controller.abort();await assert.rejects(()=>client.bundle('bsc-software','2026-2027',{signal:controller.signal}),{name:'AbortError'});
});
