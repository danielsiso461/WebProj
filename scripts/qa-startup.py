#!/usr/bin/env python3
"""Verify actual npm start default/configured ports. Requires loopback access."""
import json,os,pathlib,signal,subprocess,sys,time,urllib.request
target,out=map(pathlib.Path,sys.argv[1:]);out.mkdir(parents=True,exist_ok=True);results=[]
for port in [3000,34721]:
 env=os.environ.copy()
 if port==3000:env.pop('PORT',None)
 else:env['PORT']=str(port)
 logpath=out/('npm-start-'+str(port)+'.log')
 with logpath.open('w') as log:
  p=subprocess.Popen(['npm','start'],cwd=target,env=env,stdout=log,stderr=subprocess.STDOUT,start_new_session=True)
  try:
   response=None
   for attempt in range(100):
    try:response=urllib.request.urlopen('http://127.0.0.1:'+str(port)+'/',timeout=1);break
    except Exception:time.sleep(.05)
   assert response and response.status==200,'npm start unreachable'
   for asset in ['style.css','app.js']:assert urllib.request.urlopen('http://127.0.0.1:'+str(port)+'/'+asset,timeout=2).status==200
   results.append({'command':'npm start','port':port,'exitDuringCheck':p.poll(),'http':response.status,'assets':200,'pass':True})
  finally:
   os.killpg(p.pid,signal.SIGTERM);p.wait(timeout=5)
(out/'startup.json').write_text(json.dumps(results,indent=2)+'\n');print(json.dumps(results))
