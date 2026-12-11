"""Aggregate an isolated six-class stage and verify coverage/data gates."""
import collections
import json
import statistics
import sys
from pathlib import Path


lines = Path(sys.argv[1]).read_text().splitlines()
def rows(prefix):
    return [json.loads(x[len(prefix):]) for x in lines if x.startswith(prefix)]
stage, = (json.loads(x) for x in lines if x.startswith('{"kind":"stage",'))
save, = (json.loads(x) for x in lines if x.startswith('{"kind":"soak-checkpoint",'))
reopen, = (json.loads(x) for x in lines if x.startswith('{"kind":"soak-storage-reopened",'))
expected={'warrior','archer','mage','paladin','assassin','cannoneer'}
classes=stage['fixtureSummary']['classes']
assert set(classes)==expected and all(c['accepted']>0 for c in classes.values())
assert stage['started']==stage['n']==save['accounts']==save['saveReplays']==reopen['accounts']==reopen['matched']
assert reopen['classes']==6
for action in stage['background'].values():
    assert sum(action['codes'].values())+action['skips']==action['planned']
assert stage['turnAge']['n']+stage['turnAge']['missing']==stage['all']['requests']
assert stage['turnAge']['n']>0
coverage=stage.get('scenarioCoverage')
if coverage is not None:
    assert coverage['travelAttempted']==coverage['travelAccepted']==coverage['travelReplayed']==coverage['travelArrived']==4
    assert coverage['travelRejected']==0
    assert coverage['pauses']==coverage['reconnected']==coverage['distinctPeerIds']==4
    assert coverage['pausedPresence']>0

steady=lambda prefix:[v for v in rows(prefix) if stage['t0']+2000<=v['at']<=stage['t1']]
ticks=collections.defaultdict(lambda:dict(turns=0,gapMaxMs=0,gapsOver150=0,turnMaxMs=0))
for r in steady('SOAK_AREA '):
    for k,v in r['areas'].items():
        a=ticks[k]
        for label in ('turns','gapsOver150'):
            a[label]+=v[label]
        for label in ('gapMaxMs','turnMaxMs'):
            a[label]=max(a[label],v[label])
assert {'forest','north','ancient','desert'} <= set(ticks)
ram=[r['rssMiB'] for r in steady('SERVER_LOOP_DIAG ')]
assert len(ram)>4
quarter=max(1,len(ram)//4)
# Keep comparable windows for a 30/60-minute run without publishing raw per-second telemetry.
clock_rows=steady('SERVER_LOOP_DIAG ')
area_rows=steady('SOAK_AREA ')
client_rows=rows('CLIENT_LOOP_DIAG ')
windows=[]
for since in range(0,stage['elapsedMs'],300000):
    begin=stage['t0']+since
    end=min(stage['t1'],begin+300000)
    cr=[r for r in client_rows if begin<=r['at'] and r['at']+1000<=end]
    sr=[r for r in clock_rows if begin<=r['at']<end]
    tr=[r['areas'] for r in area_rows if begin<=r['at']<end]
    if not sr:
        continue
    zones={name:{'worstGapMs':max((w.get(name,{}).get('gapMaxMs',0) for w in tr),default=0),
                 'turns':sum(w.get(name,{}).get('turns',0) for w in tr)}
           for name in ('forest','north','ancient','desert')}
    windows.append(dict(secondsFromEntry=since//1000,serverSamples=len(sr),clientSamples=len(cr),
                        reportedPresence=sum(r['requestCount'] for r in cr),
                        skips=sum(r['skipCount'] for r in cr),over250ms=sum(r['over250'] for r in cr),
                        rssMedianMiB=statistics.median(r['rssMiB'] for r in sr),
                        rssPeakMiB=max(r['rssMiB'] for r in sr),
                        cpuUtilizationMedian=statistics.median(r['utilization'] for r in sr),
                        realmDispatch=zones))

print(json.dumps({
 'players':stage['n'],'seconds':round(stage['elapsedMs']/1000,3),'classes':classes,'save':save,'reopen':reopen,
 'p95':stage['all']['p95'],'p99':stage['all']['p99'],'codes':stage['all']['codes'],'skips':stage['skip'],
 'turnAge':stage['turnAge'],'areaDispatch':ticks,'background':stage['background'],'scenarioCoverage':coverage,
 'rssPeakMiB':max(ram),'rssFirstQuartileMedianMiB':statistics.median(ram[:quarter]),
 'rssLastQuartileMedianMiB':statistics.median(ram[-quarter:]),'timeWindows':windows
},indent=2))
