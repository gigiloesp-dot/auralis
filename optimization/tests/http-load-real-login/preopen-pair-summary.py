"""Compare two sequential localhost trials and only print aggregate metrics."""
import json
import sys
from pathlib import Path


def trial(path, wants_preopen):
    lines = Path(path).read_text().splitlines()

    def records(prefix):
        return [json.loads(l[len(prefix):]) for l in lines if l.startswith(prefix)]

    events = [json.loads(l) for l in lines if l.startswith("{")]
    stage, = [e for e in events if e.get("kind") == "stage"]
    auth, = [e for e in events if e.get("kind") == "initialize"]
    opens = [e for e in events if e.get("kind") == "preopen-http"]
    trace, = records("HTTP_PATH_DIAG ")
    assert auth["checked"] == auth["ok"] == stage["n"]
    assert bool(opens) == wants_preopen
    if wants_preopen:
        assert len(opens) == 1 and opens[0]["free"] >= opens[0]["requested"] == stage["n"]
    assert trace["missing"] == 0 and trace["valid"] == stage["all"]["requests"]
    assert trace["fresh"] + trace["reused"] == trace["valid"]
    assert sum(r["skips"] for r in stage["periods"]) == stage["skip"]
    assert sum(r["responses"] for r in stage["periods"]) == trace["valid"]
    assert sum(r["attempted"] for r in stage["periods"]) == trace["valid"] + stage["skip"]
    client = [r for r in records("CLIENT_LOOP_DIAG ") if "slowest" in r]
    assert client
    tail = max(client, key=lambda r: r["slowest"]["ms"])
    server = [r for r in records("SERVER_LOOP_DIAG ")
              if r["at"] - r["elapsedMs"] >= stage["t0"] and r["at"] <= stage["t1"]]
    sched = [r.get("kernel", {}).get("thread", {}) for r in server]
    tcp = [r.get("kernel", {}).get("namespaceTcp", {}) for r in server]
    combined = {k: sum(row.get(k, 0) for row in tcp)
                for k in set().union(*(row.keys() for row in tcp))}
    stats = {
        "test": "preopen" if wants_preopen else "normal",
        "players": stage["n"], "elapsedMs": stage["elapsedMs"],
        "joinWindowMs": stage["joinWindow"], "slotPeriodMs": stage["period"],
        "missReason": stage["missReason"], "status": stage["all"]["codes"],
        "rateWindows": [{"at": t, **r} for t, r in zip(stage["marks"], stage["periods"])],
        "latency": {k: stage["all"][k] for k in ("p50", "p95", "p99", "max")},
        "reused": trace["reused"], "fresh": trace["fresh"],
        "preopen": opens[0] if opens else None,
        "maxRequestWindowSecond": round((tail["at"]-stage["t0"])/1000,3),
        "maxRequestStagesMs": {k: round(v,2) if isinstance(v,float) else v for k,v in tail["slowest"].items()},
        "serverFullWindows": len(server),
        "serverLoopMaxMs": max((r["loopMaxMs"] or 0 for r in server), default=None),
        "serverGcMaxMs": max((r["gcMaxMs"] for r in server), default=None),
        "threadMaxRunnableWaitMsPerWindow": max((r[k] for r in sched for k in ("runnableWaitMs",) if k in r), default=None),
        "namespaceTcpCounterDeltas": combined,
    }
    return stage, stats


p, pc = trial(sys.argv[1], True)
n, nc = trial(sys.argv[2], False)
assert p["t1"] < n["t0"], "Preopened trial must run first, without timing-window overlap"
assert p["n"] == n["n"] and p["joinWindow"] == n["joinWindow"] == p["period"] == n["period"]
assert abs(p["elapsedMs"]-n["elapsedMs"]) < 2000, "Incomparable timing durations"
print(json.dumps(pc, ensure_ascii=False))
print(json.dumps(nc, ensure_ascii=False))
