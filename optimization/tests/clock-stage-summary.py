import json,sys,statistics
from pathlib import Path
lines=Path(sys.argv[1]).read_text().splitlines()
regular=[json.loads(line) for line in lines if line.startswith('{')]
stage=next((x for x in regular if x.get('kind')=='stage'), None)
if stage is None:
    print('Stage pending:', str(regular[-1])[:400] if regular else 'no result')
    raise SystemExit(0)
windows=[json.loads(l.split(' ',1)[1]) for l in lines if l.startswith('CLOCK_DIAG ')]
windows=[r for r in windows if stage['t0']+1000<=r['t']<=stage['t1']]
categories=('maxPrepare','maxSkills','maxMonsters')
pct=lambda xs,n: sorted(xs)[min(len(xs)-1,int(n*len(xs)))]
hist={}
for k in ('maxMs',*categories):
    xs=[r[k] for r in windows]
    hist[k]={name:round(f,2)for name,f in zip(('median','p95','max'), (statistics.median(xs),pct(xs,.95),max(xs)))} if xs else {}
worst=sorted(windows,key=lambda r:r['maxMs'],reverse=True)[:5]
report=dict(initial=next((x for x in regular if x.get('kind')=='initialize'),None),n=stage['n'],elapsedMs=stage['elapsedMs'],http=stage['all'],skips=stage['skip'],missReason=stage['missReason'],stopReason=stage['stopReason'],windows=len(windows),clock=hist,steps=sum(r['steps']for r in windows),overSlice=sum(r['slow']for r in windows),worst=worst)
print(json.dumps(report,indent=2,ensure_ascii=False))
