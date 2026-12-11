"""Summarize synthetic phase, span, and event-loop windows without raw data."""
import json
import sys
from pathlib import Path

lines = Path(sys.argv[1]).read_text().splitlines()


def records(prefix):
    return [json.loads(line[len(prefix):]) for line in lines if line.startswith(prefix)]


phases = records("CLOCK_DIAG ")
sync = records("SYNC_SPAN_DIAG ")
loops = records("SERVER_LOOP_DIAG ")
stages = [json.loads(line) for line in lines if line.startswith('{"kind":"stage",')]
if len(stages) != 1 or not phases or not sync or not loops:
    raise ValueError("Expected one completed instrumented local trial")
s = stages[0]
start, finish = s["t0"], s["t1"]

# Keep right-edge windows but omit setup. The very last partial second may
# not have been published before shutdown; report window count with totals.
loops = [r for r in loops if start + 1000 <= r["at"] <= finish + 1000]
phases = [r for r in phases if start + 1000 <= r["t"] <= finish + 1000]
sync = [r for r in sync if start + 1000 <= r["t"] <= finish + 1000]
if not loops or not phases or not sync:
    raise ValueError("Missing complete timing windows")


def round_metrics(row):
    return {k: round(v, 2) if isinstance(v, float) else v for k, v in row.items()}


def near(rows, timestamp, field, duration=1400):
    return [r for r in rows if abs(r[field]-timestamp) < duration]


summary = {
    "n": s["n"], "elapsedMs": s["elapsedMs"], "requests": s["all"]["requests"], "skips": s["skip"],
    "responses": s["all"]["codes"], "windows": [len(loops), len(phases), len(sync)],
    "clockSteps": sum(r["steps"] for r in phases), "clockOverSlice": sum(r["slow"] for r in phases),
    "phaseMaxMs": round_metrics({k: max(r[k] for r in phases) for k in ("maxMs", "maxPrepare", "maxSkills", "maxMonsters")}),
    "syncSpans": {k: round_metrics({
        "maxMs": max(r["spans"][k]["max"] for r in sync),
        "count": sum(r["spans"][k]["count"] for r in sync),
        "over20": sum(r["spans"][k]["over20"] for r in sync),
        "over100": sum(r["spans"][k]["over100"] for r in sync),
    }) for k in ("chunkMiss", "accountWrite", "jsonReply")},
}
print(json.dumps(summary))
for r in sorted(loops,key=lambda x: x["loopMaxMs"] or 0,reverse=True)[:5]:
    stamp = r["at"]
    phase = near(phases, stamp, "t")
    spans = near(sync, stamp, "t")
    row = {
        "sec": (stamp-start)/1000, "maxLoopMs": r["loopMaxMs"], "maxGcMs": r["gcMaxMs"],
        "nearTickMaxMs": max((p["maxMs"] for p in phase), default=None),
        "nearMonstersMaxMs": max((p["maxMonsters"] for p in phase), default=None),
        **{k: max((p["spans"][k]["max"] for p in spans), default=None) for k in summary["syncSpans"]},
    }
    print(json.dumps(round_metrics(row)))
