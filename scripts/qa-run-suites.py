#!/usr/bin/env python3
"""Run inherited suites without editing a tested checkout."""
import json, pathlib, subprocess, sys, time
target = pathlib.Path(sys.argv[1]).resolve()
output = pathlib.Path(sys.argv[2]).resolve()
output.mkdir(parents=True, exist_ok=True)
commands = [('install',['npm','install','--ignore-scripts','--no-audit','--no-fund']),('check',['npm','run','check']),('node',['npm','test']),('python',['npm','run','test:python']),('browser',['npm','run','test:browser'])]
results = []
for name, command in commands:
    start = time.monotonic()
    with (output / (name+'.log')).open('w') as log:
        try:
            result = subprocess.run(command, cwd=target, stdout=log, stderr=subprocess.STDOUT, timeout=180)
            code = result.returncode
        except subprocess.TimeoutExpired:
            code = 124
            log.write('\nQA TIMEOUT after 180 seconds\n')
    results.append(dict(name=name, command=command, exit=code, seconds=round(time.monotonic()-start,2)))
    (output/'commands.json').write_text(json.dumps(results,indent=2)+'\n')
print(json.dumps(results))
