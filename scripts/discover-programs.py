#!/usr/bin/env python3
"""Discover degree pages from the official homepage; stage coverage for manual review."""
import argparse,datetime,hashlib,importlib.util,json,pathlib,re,urllib.parse,urllib.request
spec=importlib.util.spec_from_file_location('research',pathlib.Path(__file__).with_name('refresh-sources.py'));research=importlib.util.module_from_spec(spec);spec.loader.exec_module(research)
def discover(html):
 page=research.Page();page.feed(html);programs={}
 for href,title in page.links:
  url=urllib.parse.urljoin(research.SEEDS[0],href);p=urllib.parse.urlsplit(url);path=p.path.rstrip('/');title=' '.join(title.split())
  if p.hostname!='w3.braude.ac.il' or not title:continue
  level='msc' if re.search(r'/Msc-[^/]+$',path) else 'bsc' if re.search(r'/bsc[^/]*-[^/]+$',path) or path in ['/department/civil','/combined-bsc/elec-mech','/combined-bsc/elec-math'] else None
  if not level:continue
  # Exclude navigation-date decorations and duplicate homepage cards.
  if len(title)>100 or re.search(r'\d{2}/\d{2}/\d{4}',title):continue
  slug=path.split('/')[-1].lower();id=(level+'-'+slug if not slug.startswith(level) else slug)
  if slug=='civil':id='bsc-civil'
  if slug=='bsc1-software':id='bsc-software'
  if id not in programs:programs[id]={'id':id,'name':title.rstrip('*'),'degreeLevel':level,'sourceUrl':'https://w3.braude.ac.il'+path+'/','discoveredFrom':'https://w3.braude.ac.il/','verificationStatus':'listed_on_official_homepage','entryYears':[]}
 return list(programs.values())
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--homepage',required=True);p.add_argument('--output',required=True,type=pathlib.Path);a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True)
 programs=discover(pathlib.Path(a.homepage).read_text());r=research.Research();records=[]
 class Redirect(urllib.request.HTTPRedirectHandler):
  def redirect_request(self,req,fp,code,msg,headers,newurl):
   if not research.safe(newurl) or not r.allowed(newurl):raise ValueError('Redirect excluded')
   return super().redirect_request(req,fp,code,msg,headers,newurl)
 urllib.request.install_opener(urllib.request.build_opener(Redirect()))
 for program in programs:
  url=program['sourceUrl'];rec={'url':url,'programId':program['id'],'retrievedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'discoveredFrom':program['discoveredFrom']}
  try:
   if not r.allowed(url):raise ValueError('robots.txt disallows or is unavailable')
   with r.request(url) as response:
    rec.update(httpStatus=response.status,finalUrl=response.url);body=response.read(4000001)
    if len(body)>4000000:raise ValueError('4 MB limit exceeded')
    html=body.decode('utf8','replace');page=research.Page();page.feed(html);rec.update(status='accessed',pageTitle=''.join(page.title),sha256=hashlib.sha256(body).hexdigest())
    (a.output/(program['id']+'.html')).write_bytes(body);(a.output/(program['id']+'.txt')).write_text(page.plain())
    links=[{'url':urllib.parse.urljoin(url,u),'title':' '.join(t.split())} for u,t in page.links if '/shnaton-26-27/' in u and research.safe(urllib.parse.urljoin(url,u))];program['curriculumCandidates']=list({x['url']:x for x in links}.values())
    program['pageTitle']=rec['pageTitle'];program['retrievedAt']=rec['retrievedAt'];program['httpStatus']=rec['httpStatus']
  except Exception as e:
   rec.update(status='failed',error=str(e));rec['httpStatus']=getattr(e,'code',rec.get('httpStatus'));program.update(httpStatus=rec['httpStatus'],accessError=str(e),retrievedAt=rec['retrievedAt'])
  records.append(rec);print(program['id'],rec.get('httpStatus'),rec['status'],flush=True)
 (a.output/'programs-candidate.json').write_text(json.dumps({'programs':programs,'records':r.records+records},ensure_ascii=False,indent=2)+'\n')
