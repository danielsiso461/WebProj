#!/usr/bin/env python3
"""Stage semester-table facts for manual review; preserve unknown/complex conditions."""
import argparse, datetime, json, math, re
from html.parser import HTMLParser
URL='https://w3.braude.ac.il/shnaton-26-27/bsc/software/'
class Cell(HTMLParser):
 def __init__(self):super().__init__();self.text=[];self.bold=[];self.b=0;self.sup=0
 def handle_starttag(self,t,a):
  if t in ('strong','b'):self.b+=1
  if t=='sup':self.sup+=1
  if t=='br':self.text.append(' / ')
 def handle_endtag(self,t):
  if t in ('strong','b'):self.b=max(0,self.b-1)
  if t=='sup':self.sup=max(0,self.sup-1)
 def handle_data(self,d):
  if not self.sup:self.text.append(d)
  if self.b:self.bold.append(d)
def cell(h):
 p=Cell();p.feed(h);return ' '.join(''.join(p.text).split()),re.findall(r'\b\d{5,6}\b',''.join(p.bold))
def extract(html):
 parts=re.split(r'<a[^>]*class="accordion-title"[^>]*>סמסטר (\d+)</a>',html)
 if parts[1::2]!=list(map(str,range(1,9))):raise ValueError('Expected exactly eight semester tables; review changed source structure')
 courses=[];excluded=[];today=datetime.date.today().isoformat()
 for i in range(1,len(parts),2):
  sem=int(parts[i]);rows=re.findall(r'<tr\b[^>]*>(.*?)</tr>',parts[i+1].split('</table>')[0],re.S)
  for row in rows[1:]:
   cells=[cell(c) for c in re.findall(r'<t[dh]\b[^>]*>(.*?)</t[dh]>',row,re.S)]
   if not cells:continue
   if not re.fullmatch(r'\d{5,6}',cells[0][0]):
    if len(cells)>1 and cells[1][0] and 'סך הכל' not in cells[0][0]:excluded.append({'recommendedSemester':sem,'description':cells[1][0],'reason':'No course identifier in source row'})
    continue
   if len(cells) not in (7,8):raise ValueError('Unexpected table shape')
   id,name=cells[0][0],cells[1][0].replace(' / ',' ');raw,bold=cells[-1];ids=list(dict.fromkeys(re.findall(r'\b\d{5,6}\b',raw)))
   complex=bool(re.search(r'ציון|פטור| או |יע"ל',raw)) or id in ('61179','61180','61756','61757','62027')
   courses.append({'id':id,'name':name,'year':math.ceil(sem/2),'semester':1 if sem%2 else 2,'recommendedSemester':sem,'credits':float(cells[-2][0]) if re.fullmatch(r'\d+(\.\d+)?',cells[-2][0]) else None,'prerequisites':None if complex else [x for x in ids if x not in bold],'corequisites':bold,'requirementsText':raw,'requirementsStatus':'manual_review_required' if complex else 'parsed_simple','sourceUrl':URL,'pageTitle':'הנדסת תוכנה — שנתון תשפ״ז','academicYear':'2026-2027','retrievedAt':today,'verificationStatus':'needs_review','groups':[]})
 # Explicit prose footnotes supplement formatting in the source table.
 overrides={'61179':['61180'],'61180':['61179'],'61756':['61757','62027'],'61757':['61756','62027'],'62027':['61756','61757']}
 for c in courses:
  if c['id'] in overrides:c['corequisites']=overrides[c['id']]
 known={c['id'] for c in courses}
 for c in courses:
  if c['prerequisites'] is not None and any(p not in known for p in c['prerequisites']):c['prerequisites']=None;c['requirementsStatus']='manual_review_required'
 return {'schemaVersion':1,'curriculumYear':'2026-2027','status':'needs_review','sourceUrl':URL,'verifiedAt':None,'timetable':{'status':'unavailable','sourceUrl':'https://info.braude.ac.il/yedion/fireflyweb.aspx?prgname=Enter_Search','validFrom':None,'validUntil':None},'courses':courses,'excludedRows':excluded}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--html',required=True);p.add_argument('--output',required=True);a=p.parse_args();data=extract(open(a.html,encoding='utf8').read());open(a.output,'w',encoding='utf8').write(json.dumps(data,ensure_ascii=False,indent=2)+'\n');print(len(data['courses']),'courses staged; manual review required')
