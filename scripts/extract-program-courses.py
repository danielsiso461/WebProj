#!/usr/bin/env python3
"""Extract bounded table facts. Unknown requirements stay null; output requires review."""
import argparse,datetime,importlib.util,json,math,pathlib,re
spec=importlib.util.spec_from_file_location('cells',pathlib.Path(__file__).with_name('extract-curriculum.py'));cells=importlib.util.module_from_spec(spec);spec.loader.exec_module(cells)
def tables(html,master=False):
 if master:
  for i,table in enumerate(re.findall(r'<table\b[^>]*>(.*?)</table>',html,re.S)):yield None,i,table
 else:
  # Only the initial consecutive main semester sequence, never alternate tracks.
  parts=re.split(r'<a[^>]*class="accordion-title"[^>]*>סמסטר (\d+)\*?</a>',html);expected=1
  for i in range(1,len(parts),2):
   sem=int(parts[i])
   if sem!=expected:break
   expected+=1
   match=re.search(r'<table\b[^>]*>(.*?)</table>',parts[i+1],re.S)
   if match:yield sem,i,match[1]
def extract(html,source,master=False,retrieved_at=None):
 retrieved_at=retrieved_at or datetime.date.today().isoformat()
 courses={}
 for sem,index,table in tables(html,master):
  rows=re.findall(r'<tr\b[^>]*>(.*?)</tr>',table,re.S)
  if not rows:continue
  headers=[cells.cell(c)[0] for c in re.findall(r'<t[dh]\b[^>]*>(.*?)</t[dh]>',rows[0],re.S)]
  def find(pattern):return next((i for i,h in enumerate(headers) if re.search(pattern,h)),None)
  idcol=find(r'מספר הקורס|סימול');namecol=find(r'שם.*קורס');creditcol=find(r'נקודות זכות|נ[״"\']ז');reqcol=find(r'קדם')
  if idcol is None or namecol is None:continue
  for row in rows[1:]:
   values=[cells.cell(c)[0] for c in re.findall(r'<t[dh]\b[^>]*>(.*?)</t[dh]>',row,re.S)]
   if len(values)!=len(headers):continue
   id=values[idcol];name=values[namecol].replace(' / ',' ')
   if not re.fullmatch(r'\d{5,6}',id) or not name:continue
   credit=values[creditcol] if creditcol is not None else ''
   credits=float(credit) if re.fullmatch(r'\d+(\.\d+)?',credit) else None
   if id in courses:
    # Do not silently choose between conflicting rows/credit variants.
    if courses[id]['credits']!=credits:courses[id]['credits']=None;courses[id]['dataNotes']='מופיעים ערכי נ״ז שונים בטבלאות; נדרשת בדיקת מסלול.'
    continue
   courses[id]={'id':id,'name':name,'year':math.ceil(sem/2) if sem else None,'semester':1 if sem and sem%2 else 2 if sem else None,'recommendedSemester':sem,'recommendationStatus':'source_semester_table' if sem else 'unknown','credits':credits,'prerequisites':None,'corequisites':[],'requirementsStatus':'unresolved','requirementsText':values[reqcol] if reqcol is not None else 'לא חולצו תנאי קדם מטבלה זו; נדרשת בדיקה במקור.','sourceTableIndex':index,'sourceUrl':source,'academicYear':'2026-2027','retrievedAt':retrieved_at,'verificationStatus':'needs_review','groups':[]}
 return list(courses.values())
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--html',required=True);p.add_argument('--url',required=True);p.add_argument('--master',action='store_true');p.add_argument('--retrieved-at',required=True);p.add_argument('--output',required=True);a=p.parse_args();out=extract(pathlib.Path(a.html).read_text(),a.url,a.master,a.retrieved_at);pathlib.Path(a.output).write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n');print(len(out),'table records staged for review')
