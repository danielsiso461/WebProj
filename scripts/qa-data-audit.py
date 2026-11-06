#!/usr/bin/env python3
"""Structural local-data checks only; no verification of official academic facts."""
import collections,json,pathlib,sys
root=pathlib.Path(sys.argv[1]);out=pathlib.Path(sys.argv[2])
load=lambda p:json.loads((root/p).read_text())
registry=load('data/programs.json');sources=load('data/sources.json');source_ids={s['id'] for s in sources}
findings=[];summary=[]
def duplicates(items):return [k for k,v in collections.Counter(items).items() if v>1]
for label,items in [('program IDs',[p['id'] for p in registry['programs']]),('source IDs',[s['id'] for s in sources])]:
 for item in duplicates(items):findings.append({'type':'duplicate '+label,'id':item})
for program in registry['programs']:
 for entry in program['entryYears']:
  bundle=load('data/programs/'+program['id']+'/'+entry['year']+'.json');a=bundle['academic'];courses=a['courses'];ids={c['id'] for c in courses}
  for key,value in [('programId',program['id']),('entryYear',entry['year'])]:
   if bundle[key]!=value:findings.append({'type':'identity','program':program['id'],'key':key})
  for c in courses:
   for key in ['prerequisites','corequisites']:
    for ref in c.get(key) or []:
     if ref not in ids or ref==c['id']:findings.append({'type':'bad '+key,'program':program['id'],'course':c['id'],'ref':ref})
   if c.get('credits') is not None and (not isinstance(c['credits'],(int,float)) or c['credits']<0):findings.append({'type':'bad credits','program':program['id'],'course':c['id']})
  graph={c['id']:c.get('prerequisites') or [] for c in courses};visited=set();stack=set()
  def visit(node):
   if node in stack:findings.append({'type':'prerequisite cycle','program':program['id'],'course':node});return
   if node in visited:return
   visited.add(node);stack.add(node)
   for ref in graph.get(node,[]):visit(ref)
   stack.remove(node)
  for node in graph:visit(node)
  for cat in bundle['knowledge']['categories']:
   for sub in cat['subcategories']:
    for e in sub['entries']:
     for ref in e['sourceIds']:
      if ref not in source_ids:findings.append({'type':'missing source','program':program['id'],'entry':e['id'],'ref':ref})
  summary.append({'program':program['id'],'year':entry['year'],'courses':len(courses),'status':a['status'],'missingCredits':sum(c.get('credits') is None for c in courses),'unknownPrerequisites':sum(c['prerequisites'] is None for c in courses),'unclassifiedSemesters':sum(c['year'] is None for c in courses),'groups':sum(len(c['groups']) for c in courses)})
result={'programs':len(registry['programs']),'degreeCounts':dict(collections.Counter(p['degreeLevel'] for p in registry['programs'])),'courseRecords':sum(p['courses'] for p in summary),'findings':findings,'summary':summary,'note':'Cross-program course-code reuse is allowed; missing fields are coverage limitations, not invented or corrected facts.'}
out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n');print(json.dumps({k:v for k,v in result.items() if k!='summary'}))
