"""Compare complete local HTTP bodies; selected server diagnostics are steady windows."""
import json
import statistics
import sys
from pathlib import Path


def summarize(path, candidate):
    lines = Path(path).read_text().splitlines()
    stage, = (json.loads(l) for l in lines if l.startswith('{"kind":"stage",'))
    init, = (json.loads(l) for l in lines if l.startswith('{"kind":"initialize",'))
    assert init['ok'] == init['checked'] == stage['n'] == stage['started']
    assert stage['all']['codes'] == {'200': stage['all']['requests']}
    assert not any(key.startswith('fixture:') for key in stage['all']['action'])
    summary = stage['fixtureSummary']
    assert bool(summary['deltaFrames']) == candidate
    assert summary['legacyFrames'] > 0
    if candidate:
        assert summary['deltaPlayers'] and summary['deliberateDrops']
        assert summary['deliberateDrops'] == summary['recovered']
    records = [json.loads(l.split(' ', 1)[1]) for l in lines if l.startswith('SERVER_LOOP_DIAG ')]
    steady = [r for r in records if stage['t0']+3000 <= r['at'] <= stage['t1']-1000]
    assert len(steady) >= 10
    return dict(test='wire' if candidate else 'legacy', t0=stage['t0'], t1=stage['t1'],
                players=stage['n'], ms=stage['elapsedMs'], skips=stage['skip'],
                fixture=summary, all=stage['all'], steady_windows=len(steady),
                event_loop_util_median=statistics.median(r['utilization'] for r in steady),
                main_thread_ms_per_second=round(1000*sum(r['kernel']['thread'].get('runMs', 0) for r in steady)
                                                /sum(r['elapsedMs'] for r in steady), 2),
                peak_rss_mib=max(r['rssMiB'] for r in steady))


legacy=summarize(sys.argv[1], False)
wire=summarize(sys.argv[2], True)
assert legacy['t1'] <= wire['t0'] and legacy['players'] == wire['players']
assert abs(legacy['ms'] - wire['ms']) < 2000
for row in (legacy, wire):
    print(json.dumps(row, ensure_ascii=False))
