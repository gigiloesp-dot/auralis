"""Produce compact loopback test evidence without exposing raw traces."""
import json
import statistics
import sys
from pathlib import Path


lines = Path(sys.argv[1]).read_text().splitlines()
def rows(prefix):
    return [json.loads(l[len(prefix):]) for l in lines if l.startswith(prefix)]
stage, = (json.loads(l) for l in lines if l.startswith('{"kind":"stage",'))
warm = [json.loads(l) for l in lines if l.startswith('{"kind":"warmup",')]
assert stage['mode'] == 'dispersed'
assert {r['region'] for r in warm} == {'forest','north','ancient','desert'}
assert stage['n'] == stage['started']
steady = [r for r in rows('SERVER_LOOP_DIAG ') if stage['t0']+1000 <= r['at'] <= stage['t1']]
assert not steady or len(steady)>10
total = sum(r['attempted'] for r in stage['periods'])
assert total == stage['all']['requests']+stage['skip']
print(json.dumps(dict(stage_seconds=stage['elapsedMs']/1000,health=dict(planned=total,skipped=stage['skip'],
           misses=stage['missReason'],tails=stage['periods'],all=stage['all']),
           warmup={r['region']:round(r['firstPresenceMs'],1) for r in warm},
           server_windows=len(steady),rss_peak_mib=max((r['rssMiB'] for r in steady),default=None),
           peak_server_event_loop_ms=max((r['loopMaxMs'] or 0 for r in steady),default=None),
           median_server_utilization_pct=statistics.median(r['utilization'] for r in steady) if steady else None), indent=2))
