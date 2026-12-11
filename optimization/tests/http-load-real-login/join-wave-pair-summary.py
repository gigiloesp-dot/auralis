"""Extract only aggregate timings and actions from sequential loopback runs."""
import json
import sys
from pathlib import Path


def summarize(path, candidate):
    lines = Path(path).read_text().splitlines()

    def records(prefix):
        return [json.loads(l[len(prefix):]) for l in lines if l.startswith(prefix)]

    complete, = [json.loads(l) for l in lines if l.startswith('{"kind":"stage",')]
    init, = [json.loads(l) for l in lines if l.startswith('{"kind":"initialize",')]
    wave, = records("LATE_JOIN_WAVE_DIAG ")
    queue = records("JOIN_PREP_DIAG ")
    assert complete["mode"] == "clustered"
    assert init["checked"] == init["ok"] == complete["n"] == complete["started"]
    assert bool(queue) == candidate
    assert wave["residentCount"] + wave["newcomerCount"] == complete["n"]
    for group in ("resident", "newcomer"):
        q = wave[group]
        assert q["attempted"] == q["replies"] + q["skips"]
    summary = {
        "test": "queue" if candidate else "direct",
        "players": complete["n"], "elapsedMs": complete["elapsedMs"],
        "latency": {k: complete["all"][k] for k in ("p50", "p95", "p99", "max")},
        "status": complete["all"]["codes"], "skips": complete["skip"],
        "actions": {k: complete["all"]["action"].get(k, 0) for k in ("strike:accepted", "skill:accepted", "save:saved")},
        "wave": wave,
        "queue": queue[-1] if queue else None,
    }
    return complete, summary


left, candidate = summarize(sys.argv[1], True)
right, control = summarize(sys.argv[2], False)
if len(sys.argv)==4 and sys.argv[3]=="--direct-first":
    assert right["t1"] <= left["t0"]
elif len(sys.argv)==3:
    assert left["t1"] <= right["t0"]
else:
    raise SystemExit("usage: parser FIFO_LOG DIRECT_LOG [--direct-first]")
assert left["n"] == right["n"] and left["period"] == right["period"]
assert abs(left["elapsedMs"] - right["elapsedMs"]) < 2000
print(json.dumps(candidate, ensure_ascii=False))
print(json.dumps(control, ensure_ascii=False))
