#!/usr/bin/env python3
"""Summarize synthetic channel telemetry; no account or player records."""
import json, statistics, sys
from datetime import datetime
from pathlib import Path
from collections import defaultdict
MIB=1024**2
def ts(row):
    return datetime.fromisoformat(row['ts'].replace('Z','+00:00')).timestamp()
def processes(row):
    return [row['coordinator'],*filter(None,row['workers'])]
def rss(row):
    return sum(p['rss'] for p in processes(row))/MIB
def cpu(rows):
    if len(rows)<2 or ts(rows[-1])<=ts(rows[0]):return None
    periods=list(zip(rows,rows[1:]))
    elapsed=0.0;used=0
    for a,b in periods:
        x,y=processes(a),processes(b)
        if len(x)!=len(y) or any(t['cpuUs']<s['cpuUs'] for s,t in zip(x,y)):continue
        elapsed+=ts(b)-ts(a);used+=sum(t['cpuUs']-s['cpuUs'] for s,t in zip(x,y))
    return round(used/elapsed/10000,1) if elapsed else None
def sample_summary(rows):
    if not rows:return None
    def spread(vals):
        return [round(min(vals),1),round(statistics.median(vals),1),round(max(vals),1)]
    return dict(samples=len(rows),rssMinMedianMaxMiB=spread([rss(r) for r in rows]),
                gatewayRSSMiB=spread([r['coordinator']['rss']/MIB for r in rows]),
                workerRSSMiB=spread([sum(p['rss'] for p in r['workers'] if p)/MIB for r in rows]),
                meanCPUOneLogicalCorePercent=cpu(rows))
def make(path):
    events=defaultdict(list)
    for line in path.read_text().splitlines():
        try:r=json.loads(line)
        except json.JSONDecodeError:continue # last record may still be being written
        events[r.pop('kind')].append(r)
    out={}
    if events['idle']:
        wave=events['idle'][0];a,b=wave['idle0'],wave['idle1'];t=ts(wave)
        a['ts']=datetime.fromtimestamp(t-10).astimezone().isoformat()
        b['ts']=wave['ts']
        out['idle']=sample_summary([a,b])
    entered=events['entered'][0] if events['entered'] else None
    out['load']=sample_summary(events['load'])
    if entered and events['load']:
        rows=events['load'];t=ts(entered)
        out['sameFirst90Seconds']=sample_summary([r for r in rows if 0<ts(r)-t<=95])
        mature=[r for r in rows if ts(r)-t>=180]
        if len(mature)>=12:
            n=max(4,len(mature)//4)
            first,last=[rss(r) for r in mature[:n]],[rss(r) for r in mature[-n:]]
            out['matureGrowth']={'firstQuarterMedianMiB':round(statistics.median(first),1),
                'lastQuarterMedianMiB':round(statistics.median(last),1),
                'deltaMiB':round(statistics.median(last)-statistics.median(first),1),
                'lastSamplesMiB':[round(rss(r),1) for r in mature[-10:]]}
    if events['completed-load']:
        r=events['completed-load'][-1]
        keys='profile durationMs clients updates skips p50 p95 p99 worst over250 meanDecodedBytes attempts accepted skills skillEnd stored potions respawns faults workerMetrics coordinatorRSSMiB coordinatorCorePercent'.split()
        out['result']={k:r[k] for k in keys if k in r}
    if events['post-disconnect']:
        r=events['post-disconnect'][-1]
        out['postDisconnect']={'online':r['online'],'workerActors':[w['active'] if w else None for w in r['workers']],
            'rssMiB':round(rss(r),1)}
    if events['monitor-error']:out['monitorErrors']=events['monitor-error']
    return out
print(json.dumps({Path(p).name:make(Path(p)) for p in sys.argv[1:] if Path(p).exists()},indent=2))
