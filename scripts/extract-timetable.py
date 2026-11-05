#!/usr/bin/env python3
"""Extract observed components, not complete registration bundles, from public search HTML."""
import argparse,datetime,json,pathlib,re,importlib.util
spec=importlib.util.spec_from_file_location('research',pathlib.Path(__file__).with_name('refresh-sources.py'));research=importlib.util.module_from_spec(spec);spec.loader.exec_module(research)
DAYS=['ראשון','שני','שלישי','רביעי','חמישי','שישי']
def extract(file,course):
 page=research.Page();page.feed(pathlib.Path(file).read_text(encoding='utf8'));text=page.plain()
 if 'שנה"ל תשפ"ז' not in text:raise ValueError('Expected academic year תשפ״ז; review source')
 if not re.search(r'(?<!\d)'+re.escape(course['id'])+r'(?!\d)',pathlib.Path(file).read_text(encoding='utf8')):raise ValueError('Course ID not present in result')
 sections=[];omitted=0
 for index,part in enumerate(text.split('קורס מסוג ')[1:]):
  header=re.match(r'([^\n]+)\nקבוצה\s*:\s*([^\n]+)',part)
  if not header:continue
  times=re.findall(r'\n([אב])\nיום (ראשון|שני|שלישי|רביעי|חמישי|שישי)\n(\d\d:\d\d)\n(\d\d:\d\d)',part)
  if not times:omitted+=1;continue
  for semester in set(t[0] for t in times):
   meetings=[{'day':DAYS.index(day),'start':start,'end':end} for sem,day,start,end in times if sem==semester]
   sections.append({'id':course['id']+'-'+str(index)+'-'+semester,'courseId':course['id'],'courseName':course['name'],'type':header[1],'sectionId':re.sub(r'\s+','',header[2]),'semester':1 if semester=='א' else 2,'academicYear':'2026-2027','meetings':meetings,'capacityStatus':'מלא בעת הבדיקה' if 'הקורס מלא' in part else 'רשימת המתנה בעת הבדיקה' if 'רשימת המתנה' in part else 'לא הוצגה חסימת תפוסה; אין התחייבות למקום','verificationStatus':'needs_review','retrievedAt':datetime.date.today().isoformat(),'sourceUrl':'https://info.braude.ac.il/yedion/fireflyweb.aspx?prgname=Enter_Search','registrationCompatibility':'unverified'})
 return sections,omitted
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--html',required=True);p.add_argument('--course-id',required=True);p.add_argument('--academic',default='data/academic.json');p.add_argument('--output',required=True);a=p.parse_args();c=next(c for c in json.load(open(a.academic))['courses'] if c['id']==a.course_id);sections,omitted=extract(a.html,c);pathlib.Path(a.output).write_text(json.dumps({'sections':sections,'omittedWithoutTimes':omitted},ensure_ascii=False,indent=2)+'\n');print(len(sections),'sections staged; review before publication')
