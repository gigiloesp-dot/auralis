"""Summarize paired local synthetic load without printing raw lines."""
import json
import sys
from pathlib import Path

trials = {}
current = None
for line in Path(sys.argv[1]).read_text().splitlines():
    if line.startswith("PAIR_TRIAL "):
        current = line.split()[1]
        if current not in ("offset", "base") or current in trials:
            raise ValueError("unexpected trial marker")
        trials[current] = {"clock": []}
    elif current and line.startswith("{"):
        row = json.loads(line)
        if row.get("kind") == "stage":
            trials[current]["stage"] = row
        elif row.get("kind") == "initialize":
            trials[current]["init"] = row
    elif current and line.startswith("CLOCK_DIAG "):
        trials[current]["clock"].append(json.loads(line.removeprefix("CLOCK_DIAG ")))

complete = [k for k, t in trials.items() if "stage" in t and "init" in t]
if len(complete) == 2:
    first, second = (trials[k]["stage"] for k in complete)
    if first["t1"] > second["t0"]:
        raise ValueError("measured intervals must not overlap")
print("Completed trial order:", ", ".join(complete) if complete else "(pending)")
for k in complete:
    t = trials[k]
    s = t["stage"]
    c = [row for row in t["clock"] if s["t0"]+1000 <= row["t"] <= s["t1"]]
    report = {
        "trial": k, "loggedIn": t["init"]["ok"], "expected": t["init"]["checked"],
        "elapsedMs": s["elapsedMs"], "latencyMs": {f: s["all"][f] for f in ("p50", "p95", "p99", "max")},
        "responses": s["all"]["codes"], "skips": s["skip"], "missReasons": s["missReason"],
        "receivedBytes": s["all"]["rx"], "stopReason": s["stopReason"], "clockWindows": len(c),
        "clockSteps": sum(r["steps"] for r in c), "clockOverSlice": sum(r["slow"] for r in c),
    }
    print(json.dumps(report, ensure_ascii=False))
