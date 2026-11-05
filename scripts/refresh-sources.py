#!/usr/bin/env python3
"""Bounded public-source discovery. Stages evidence; never overwrites reviewed KB."""
import argparse, datetime, hashlib, json, pathlib, re, time
import urllib.error, urllib.parse, urllib.request, urllib.robotparser
from html.parser import HTMLParser
HOSTS={'w3.braude.ac.il','braude.ac.il','info.braude.ac.il'}
SEEDS=['https://w3.braude.ac.il/','https://w3.braude.ac.il/privacy/','https://w3.braude.ac.il/shnaton-26-27/bsc/software/','https://w3.braude.ac.il/forms/','https://w3.braude.ac.il/procedures-2/','https://w3.braude.ac.il/links/','https://info.braude.ac.il/yedion/fireflyweb.aspx?prgname=Enter_Search']
UA='BraudeAcademicAssistant/0.2 (public-source research; manual refresh)'
RELEVANT=re.compile(r'מלג|דקנט|שירותים לסטודנטים|סטודנטים חדשים|פרטיות|תנאי שימוש|תקנון|בחינ|ערעור|טופס|בקשה|נוהל|תוכנה')
def safe(url):
 p=urllib.parse.urlsplit(url)
 return p.scheme=='https' and p.hostname in HOSTS and not p.username and not p.password and p.port in (None,443) and not re.search(r'login|wp-admin|search/|[?&]s=',url,re.I)
class Page(HTMLParser):
 def __init__(self):super().__init__();self.skip=0;self.title=[];self.in_title=False;self.text=[];self.links=[];self.anchor=None
 def handle_starttag(self,tag,attrs):
  if tag in ('script','style','noscript'):self.skip+=1
  if tag=='title':self.in_title=True
  if tag in ('p','div','tr','li','br','h1','h2','h3'):self.text.append('\n')
  if tag in ('td','th'):self.text.append(' | ')
  if tag=='a':self.anchor=[dict(attrs).get('href',''),'']
 def handle_endtag(self,tag):
  if tag in ('script','style','noscript'):self.skip=max(0,self.skip-1)
  if tag=='title':self.in_title=False
  if tag=='a' and self.anchor:self.links.append(self.anchor);self.anchor=None
 def handle_data(self,text):
  if self.in_title:self.title.append(text)
  if not self.skip:
   self.text.append(text)
   if self.anchor:self.anchor[1]+=text
 def plain(self):return '\n'.join(x.strip() for x in ''.join(self.text).splitlines() if x.strip())
class Research:
 def __init__(self,delay=1.2):self.robots={};self.delay=delay;self.last=0;self.records=[]
 def request(self,url):
  time.sleep(max(0,self.delay-(time.monotonic()-self.last)));self.last=time.monotonic()
  return urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':UA}),timeout=25)
 def allowed(self,url):
  origin='https://'+urllib.parse.urlsplit(url).netloc
  if origin not in self.robots:
   robot=origin+'/robots.txt';record={'url':robot,'kind':'robots','retrievedAt':datetime.datetime.now(datetime.timezone.utc).isoformat()}
   try:
    with self.request(robot) as r:
     text=r.read(200001)
     if len(text)>200000:raise ValueError('robots.txt exceeds size limit')
     rp=urllib.robotparser.RobotFileParser();rp.parse(text.decode('utf8','replace').splitlines());self.robots[origin]=rp
     record.update(status='accessed',httpStatus=r.status,summary=text.decode('utf8','replace'))
   except urllib.error.HTTPError as e:
    self.robots[origin]=True if e.code==404 else False;record.update(status='not_found' if e.code==404 else 'failed',httpStatus=e.code)
   except Exception as e:self.robots[origin]=False;record.update(status='failed',error=str(e))
   self.records.append(record)
  rp=self.robots[origin]
  if isinstance(rp,bool):return rp
  self.delay=max(self.delay,float(rp.crawl_delay(UA) or rp.crawl_delay('*') or 0))
  return rp.can_fetch(UA,url)
 def run(self,out,limit):
  out.mkdir(parents=True,exist_ok=True);queue=[(u,None,'') for u in SEEDS];seen=set();attempts=0
  # Every redirect is checked before following; credentials/private endpoints are excluded.
  researcher=self
  class Redirect(urllib.request.HTTPRedirectHandler):
   def redirect_request(self,req,fp,code,msg,headers,newurl):
    if not safe(newurl) or not researcher.allowed(newurl):raise ValueError('Redirect excluded by public-source policy')
    return super().redirect_request(req,fp,code,msg,headers,newurl)
  urllib.request.install_opener(urllib.request.build_opener(Redirect()))
  while queue and attempts<limit:
   url,parent,label=queue.pop(0);url=urllib.parse.urldefrag(url)[0]
   if url in seen or not safe(url):continue
   seen.add(url);attempts+=1
   rec={'url':url,'discoveredFrom':parent,'linkTitle':label,'retrievedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'academicYear':'2026-2027' if '/shnaton-26-27/' in url else None,'verificationStatus':'unreviewed'}
   try:
    if not self.allowed(url):rec.update(status='robots_blocked');self.records.append(rec);continue
    with self.request(url) as r:
     rec.update(httpStatus=r.status,finalUrl=r.url)
     body=r.read(4000001)
     if len(body)>4000000:raise ValueError('Document exceeds 4 MB research limit')
     typ=r.headers.get_content_type();rec.update(status='accessed',httpStatus=r.status,finalUrl=r.url,contentType=typ,bytes=len(body),sha256=hashlib.sha256(body).hexdigest())
     stem=hashlib.sha256(url.encode()).hexdigest()[:16]
     if typ=='text/html':
      parser=Page();parser.feed(body.decode(r.headers.get_content_charset() or 'utf8','replace'));rec['title']=''.join(parser.title).strip();rec['localFile']=stem+'.txt';(out/rec['localFile']).write_text(parser.plain(),encoding='utf8');(out/(stem+'.html')).write_bytes(body)
      discovered=[]
      for href,text in parser.links:
       target=urllib.parse.urljoin(url,href);text=' '.join(text.split())
       if safe(target) and (RELEVANT.search(text) or re.search(r'\.(pdf|docx)$',target,re.I)):
        discovered.append((target,url,text))
      # Breadth-first: relevant HTML navigation before downloadable documents.
      discovered.sort(key=lambda x:bool(re.search(r'\.(pdf|docx)$',x[0],re.I)))
      queue.extend(discovered)
     elif typ in ('application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/octet-stream'):
      ext='.pdf' if body.startswith(b'%PDF') else '.docx' if body.startswith(b'PK') else '.bin';rec['localFile']=stem+ext;(out/rec['localFile']).write_bytes(body);rec['title']=label
     else:rec['verificationStatus']='unsupported_type'
   except Exception as e:rec.update(status='failed',error=str(e))
   self.records.append(rec);print(rec['status'],url,flush=True)
   (out/'manifest.json').write_text(json.dumps({'generatedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'maxPages':limit,'records':self.records},ensure_ascii=False,indent=2),encoding='utf8')
  (out/'manifest.json').write_text(json.dumps({'generatedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'maxPages':limit,'records':self.records,'remainingCandidates':len(queue)},ensure_ascii=False,indent=2),encoding='utf8')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--output',required=True,type=pathlib.Path);p.add_argument('--limit',type=int,default=35);a=p.parse_args()
 if not 1<=a.limit<=100:p.error('--limit must be between 1 and 100')
 Research().run(a.output,a.limit)
