import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
export const delay=ms=>new Promise(r=>setTimeout(r,ms));
export async function openBrowser(){
 const dir=await mkdtemp(path.join(tmpdir(),'academic-functionality-'));
 const chrome=spawn(process.env.CHROMIUM||'chromium',['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:'ignore'});
 let ws,seq=0;const pending=new Map(),errors=[];
 try{
  let port;for(let i=0;i<100;i++){try{port=(await readFile(path.join(dir,'DevToolsActivePort'),'utf8')).split('\n')[0];break;}catch{await delay(100);}}
  if(!port)throw Error('Chromium did not start');
  const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(tabs[0].webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text+': '+(m.params.exceptionDetails.exception?.description||''));if(m.id&&pending.has(m.id)){const p=pending.get(m.id);clearTimeout(p.timer);pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}};
  const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;const timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},10000);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));});
  await call('Runtime.enable');await call('Page.enable');
  const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
  const waitFor=async(expression,message='Browser condition not met')=>{for(let i=0;i<200;i++){if(await evaluate(expression))return;await delay(50);}throw Error(message+': '+expression);};
  const click=async selector=>{
   const point=await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)throw Error('Element missing');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
   for(const type of ['mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1});
  };
  const key=async(key,code,keyCode)=>{for(const type of ['rawKeyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:keyCode});};
  const select=async(selector,value)=>{
   const index=await evaluate(`Array.from(document.querySelector(${JSON.stringify(selector)}).options).findIndex(o=>o.value===${JSON.stringify(value)})`);
   if(index<0)throw Error('Option missing: '+value);
   await click(selector);await key('Home','Home',36);for(let i=0;i<index;i++)await key('ArrowDown','ArrowDown',40);await key('Enter','Enter',13);await key('Tab','Tab',9);
   await waitFor(`document.querySelector(${JSON.stringify(selector)}).value===${JSON.stringify(value)}`,'Native select did not change');
  };
  return {call,evaluate,waitFor,click,select,errors,
   navigate:async url=>{await call('Page.navigate',{url});await waitFor("document.readyState==='complete'");},
   screenshot:async file=>{const r=await call('Page.captureScreenshot',{format:'png'});await writeFile(file,Buffer.from(r.data,'base64'));},
   close:async()=>{ws.close();chrome.kill('SIGTERM');await delay(200);await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100});}
  };
 }catch(error){ws?.close();chrome.kill('SIGTERM');await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100});throw error;}
}
