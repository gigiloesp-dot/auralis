"""Compare the loopback 75+25 entrance experiments, preserving denominators."""
import json
import sys
from pathlib import Path


def summarize(path, span):
    lines = Path(path).read_text().splitlines()
    def rows(prefix):
        return [json.loads(x[len(prefix):]) for x in lines if x.startswith(prefix)]
    stage, = (json.loads(x) for x in lines if x.startswith('{"kind":"stage",'))
    wave, = rows("LATE_JOIN_WAVE_DIAG ")
    entries, = rows("ENTRY_READY_DIAG ")
    pathStats, = rows("HTTP_PATH_DIAG ")
    assert wave['residentCount'] == 75 and wave['newcomerCount'] == 25
    assert stage['mode'] == 'dispersed' and stage['n'] == stage['started'] == 100
    assert entries['inputSpanMs'] == span and entries['ready'] == entries['requests'] == 25
    assert {json.loads(l)['region'] for l in lines if l.startswith('{"kind":"warmup",')} == {'forest','north','ancient','desert'}
    assert all(wave[k]['skips']+wave[k]['replies']==wave[k]['attempted'] for k in ('resident','newcomer'))
    assert pathStats['valid']+pathStats['missing']==stage['all']['requests']
    trace=rows("CLIENT_LOOP_DIAG ")
    assert trace and rows("SERVER_LOOP_DIAG ")
    # Only buckets fully after the five-second late-wake observation.
    after=[r for r in trace if r['at']>=stage['t0']+wave['waveEndMs'] and r['at']+1000<=stage['t1']]
    total=sum(p['attempted'] for p in stage['periods'])
    assert total==stage['all']['requests']+stage['skip']
    return dict(span=span,t0=stage['t0'],t1=stage['t1'],seconds=stage['elapsedMs']/1000,
                statuses=stage['all']['codes'],planned=total,skipped=stage['skip'],
                p95=stage['all']['p95'],p99=stage['all']['p99'],max=stage['all']['max'],
                startupSkips=stage['periods'][0]['skips'],wave=wave,entry=entries,
                usable=entries['live'],freshSockets=pathStats['fresh'],
                after=dict(windows=len(after),skips=sum(r['skipCount'] for r in after),
                           over250=sum(r['over250'] for r in after),
                           max=max((r['maxMs'] for r in after),default=None)))


a,b=summarize(sys.argv[1],0),summarize(sys.argv[2],4500)
assert a['t1']<=b['t0'] or b['t1']<=a['t0']
assert abs(a['seconds']-b['seconds'])<=2
for s in (a,b): print(json.dumps(s,ensure_ascii=False))
