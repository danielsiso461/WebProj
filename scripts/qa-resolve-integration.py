#!/usr/bin/env python3
"""Disposable merge experiment only; never run on a development branch.

Usage: python3 qa-resolve-integration.py <conflicted-integration-worktree> <evidence>
Retain PR1 validation/cancellation/retry and PR2 visual/focus markup. Selectors
remain enabled during bundle retrieval so PR1 native cancellation still works;
this deliberately differs from PR2's disable-all loading presentation.
"""
import pathlib, re, subprocess, sys
root, out = map(pathlib.Path, sys.argv[1:])
assert subprocess.run(['git','symbolic-ref','--quiet','HEAD'],cwd=root,capture_output=True).returncode != 0, 'Require detached integration worktree'
assert subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip() == 'dca6c8afc93a84d6fc42114bd8a9555594d75e3f'
assert subprocess.check_output(['git','rev-parse','MERGE_HEAD'],cwd=root,text=True).strip() == '61bbe52a5290e22b43219f48f0fdfd60b925fccd'
out.mkdir(parents=True,exist_ok=True)
pattern = re.compile(r'^<<<<<<<[^\n]*\n(.*?)^=======\n(.*?)^>>>>>>>[^\n]*\n', re.M|re.S)
for name in ['app.js','index.html']:
    p=root/'public'/name; text=p.read_text()
    (out/('conflicted-'+name+'.txt')).write_text(text)
    text, count=pattern.subn(lambda m:m[1] if name=='app.js' else m[2],text)
    assert count == (5 if name=='app.js' else 1), 'Expected original conflict state; do not rerun on resolved files'
    print(name, count, 'conflicts resolved')
    if name=='index.html':
        text=text.replace('href="/"','href="./index.html"',1)
        text=text.replace('<main id="main-content" tabindex="-1">','<main id="main-content" tabindex="-1">\n<noscript><p role="alert">נדרשת הפעלת JavaScript כדי לבחור תואר ולהשתמש במתכנן.</p></noscript>\n<div id="startup-error" class="notice" role="alert" hidden><p></p><button id="reload-app" type="button">טעינה מחדש</button></div>')
        text=text.replace('<div class="form-actions">','<button id="retry-data" type="button" hidden>ניסיון טעינה נוסף</button><div class="form-actions">')
    else:
        text=text.replace("if(program?.entryYears.length)","$('degree-program-name').textContent=program?.name.length>30?program.name:'';\n $('degree-program').title=program?.name||'';\n if(program?.entryYears.length)")
        text=text.replace("$('degree-form').setAttribute('aria-busy',String(selectionLoading));", "$('degree-form').setAttribute('aria-busy',String(selectionLoading));\n $('degree-load-status').textContent=selectionLoading?'טוען את התכנית…':'';")
        text=text.replace("$('degree-selection').hidden=true;$('planner-content').hidden=false;", "$('degree-selection').hidden=true;$('planner-content').hidden=false;$('planner-heading').focus();")
        text=text.replace("if(version===selectionVersion)$('degree-error').textContent=err.message+' אפשר לנסות שוב או לבחור תכנית אחרת.';", "if(version===selectionVersion){$('degree-error').textContent=err.message+' אפשר לנסות שוב או לבחור תכנית אחרת.';$('degree-error').focus();}")
        text=text.replace("$('degree-selection').hidden=false;renderCoverage();", "$('degree-selection').hidden=false;renderCoverage();$('degree-heading').focus();")
        text=text.replace("$('degree-level').disabled=true;placeholder", "$('degree-form').setAttribute('aria-busy','true');$('degree-load-status').textContent='טוען את רשימת התכניות…';\n $('degree-level').disabled=true;placeholder")
    assert not re.search(r'^(<<<<<<<|=======|>>>>>>>)',text,re.M)
    p.write_text(text)
