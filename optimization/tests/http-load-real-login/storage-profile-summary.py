"""Extract totals from complete one-second windows strictly within the HTTP stage."""
import collections
import json
import sys
from pathlib import Path


lines = Path(sys.argv[1]).read_text().splitlines()
stage, = (json.loads(l) for l in lines if l.startswith('{"kind":"stage",'))
init, = (json.loads(l) for l in lines if l.startswith('{"kind":"initialize",'))
assert init['checked'] == init['ok'] == stage['n'] == stage['started']
records = [json.loads(l.split(' ', 1)[1]) for l in lines if l.startswith('STORAGE_PROFILE ')]
windows = [(prev, curr) for prev, curr in zip(records, records[1:])
           if stage['t0'] <= prev['at'] < curr['at'] <= stage['t1']]
assert len(windows) >= 5
seconds = sum(r['at'] - l['at'] for l, r in windows)/1000
assert seconds <= stage['elapsedMs']/1000
counts = collections.Counter()
stats = collections.defaultdict(lambda: dict(n=0, ms=0, max=0))
for _, row in windows:
    counts.update(row['counters'])
    for k, v in row['times'].items():
        out = stats[k]
        out['n'] += v['n']
        out['ms'] += v['ms']
        out['max'] = max(out['max'], v['max'])
for k, v in stats.items():
    v['mean_ms'] = round(v['ms']/v['n'], 5)
    v['per_wall_sec_ms'] = round(v['ms']/seconds, 3)
    v['ms'] = round(v['ms'], 3)
    v['max'] = round(v['max'], 3)
kernel = [json.loads(l.split(' ', 1)[1]) for l in lines if l.startswith('SERVER_LOOP_DIAG ')]
main = [(a,b) for a,b in zip(kernel,kernel[1:]) if stage['t0'] <= a['at'] < b['at'] <= stage['t1']]
main_run_per_sec = (round(1000*sum(r['kernel']['thread'].get('runMs',0) for _,r in main) /
                      sum(r['elapsedMs'] for _,r in main),3) if main else None)
all_responses = stage['all']
print(json.dumps(dict(n=stage['n'], stage_ms=stage['elapsedMs'], windows=len(windows), seconds=seconds,
                      responses=all_responses['codes'], p95=all_responses['p95'], p99=all_responses['p99'],
                      peak_ms=all_responses['max'], skips=stage['skip'], main_run_per_sec_ms=main_run_per_sec,
                      actions=all_responses['action'], counts=dict(counts), spans=stats), indent=2))
