"""Correlate local synthetic request windows with server busy windows."""
import json
import sys
from pathlib import Path

lines = Path(sys.argv[1]).read_text().splitlines()


def records(prefix):
    return [json.loads(line[len(prefix):]) for line in lines if line.startswith(prefix)]


stages = [
    json.loads(line) for line in lines if line.startswith('{"kind":"stage",')
]
if len(stages) != 1:
    raise ValueError("Expected one completed, isolated trial")
stage = stages[0]
clients = records("CLIENT_LOOP_DIAG ")
server = records("SERVER_LOOP_DIAG ")
if not clients or not server:
    raise ValueError("Expected both diagnostic data streams")
# Observer callbacks and timer samples can arrive after the actual blocking
# call. Match approximate overlapping windows, not a causal ranking.
peaks = sorted(
    [r for r in clients if r["skipCount"] or r["over250"]],
    key=lambda r: (r["maxMs"], r["skipCount"]),
    reverse=True,
)
all_server = [s for s in server if s["at"] >= stage["t0"] and s["at"]-s["elapsedMs"] <= stage["t1"]]
if not all_server:
    raise ValueError("Telemetry is outside the measurement interval")
total = {
    "n": stage["n"],
    "elapsedMs": stage["elapsedMs"],
    "observedClientRequests": sum(r["requestCount"] for r in clients),
    "skipped": sum(r["skipCount"] for r in clients),
    "over250ms": sum(r["over250"] for r in clients),
    "peakServerLoopMs": max((s["loopMaxMs"] or 0) for s in all_server),
    "peakGcMs": max(s["gcMaxMs"] for s in all_server),
    "peakRssMiB": max(s["rssMiB"] for s in all_server),
}
print(json.dumps(total))
for r in peaks[:10]:
    start = r["at"]
    end = start + 1000 + r["maxMs"]
    overlapping = [s for s in all_server if s["at"] >= start and s["at"]-s["elapsedMs"] < end]
    print(json.dumps({
        "startSec": round((start-stage["t0"])/1000, 3),
        "requests": r["requestCount"], "skips": r["skipCount"],
        "clientMaxMs": round(r["maxMs"], 2), "over250ms": r["over250"],
        "serverMaxTicDelayMs": max(((s["loopMaxMs"] or 0) for s in overlapping), default=None),
        "serverGcMaxMs": max((s["gcMaxMs"] for s in overlapping), default=None),
    }))
