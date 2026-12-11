"""Correlate the saved loopback HTTP-path and server windows; no request payloads."""
import collections
import json
import statistics
import sys
from pathlib import Path


lines = Path(sys.argv[1]).read_text().splitlines()
def rows(prefix):
    return [json.loads(l[len(prefix):]) for l in lines if l.startswith(prefix)]

stage, = (json.loads(l) for l in lines if l.startswith('{"kind":"stage",'))
http, = rows("HTTP_PATH_DIAG ")
server = rows("SERVER_LOOP_DIAG ")
client = rows("CLIENT_LOOP_DIAG ")
assert len(server) > 10 and len(client) > 10
assert http['valid']+http['missing'] == stage['all']['requests']
assert sum(p['attempted'] for p in stage['periods']) == stage['all']['requests']+stage['skip']
assert {json.loads(l)['region'] for l in lines if l.startswith('{"kind":"warmup",')} == {'forest','north','ancient','desert'}
metrics = [r for r in server if stage['t0']+1000 <= r['at'] <= stage['t1']]
late = [r for r in client if r['at'] >= stage['t0']+10000 and r['skipCount']]
def annotated(row):
    x = row.get('slowest')
    if not x:
        return None
    match = [r for r in server if row['at']-200 <= r['at'] <= row['at']+1000+x['ms']]
    return {'bucketMsFromStart':row['at']-stage['t0'],'skippedInBucket':row['skipCount'],'requestMs':x['ms'],
            **{k:x[k] for k in ('agentWait','connectedAfterIssue','acceptedAfterIssue','beforeServer','handler','afterReady','bodyWait','jsonDecode','reusedSocket')},
            'nearbyWindows':len(match),'nearbyMaxServerLoopMs':max((r['loopMaxMs'] or 0 for r in match),default=None),
            'nearbyMaxSchedulerWaitMs':max((r.get('kernel',{}).get('thread',{}).get('runnableWaitMs',0) for r in match),default=None)}
slow = sorted((r for r in client if 'slowest' in r),key=lambda r:r['slowest']['ms'],reverse=True)
print(json.dumps({
 'players':stage['n'],'seconds':stage['elapsedMs']/1000,'status':stage['all']['codes'],
 'p95':stage['all']['p95'],'p99':stage['all']['p99'],'max':stage['all']['max'],'skip':stage['skip'],
 'periods':stage['periods'],'missReason':stage['missReason'],'paths':http,
 'slowest':[annotated(r) for r in slow[:3]],'lateSkipBuckets':[annotated(r) for r in late[:8]],
 'serverSamples':len(metrics),'serverPeakLoopMs':max(r['loopMaxMs'] for r in metrics if r['loopMaxMs'] is not None),
 'medianServerUtilization':statistics.median(r['utilization'] for r in metrics),
 'peakRssMiB':max(r['rssMiB'] for r in metrics)
},indent=2))
