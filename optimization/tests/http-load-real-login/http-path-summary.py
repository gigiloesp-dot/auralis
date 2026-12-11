"""Report local HTTP pipeline timings without request, account or game data."""
import json
import sys
from pathlib import Path

lines = Path(sys.argv[1]).read_text().splitlines()


def records(prefix):
    return [json.loads(line[len(prefix):]) for line in lines if line.startswith(prefix)]


counts = records("HTTP_PATH_DIAG ")
windows = [r for r in records("CLIENT_LOOP_DIAG ") if "slowest" in r]
stage = [json.loads(l) for l in lines if l.startswith('{"kind":"stage",')]
if len(counts) != 1 or len(stage) != 1 or not windows:
    raise ValueError("Expected one completed, traced localhost trial")
st = stage[0]
if counts[0]["valid"] + counts[0]["missing"] != st["all"]["requests"]:
    raise ValueError("Timing counts did not cover completed requests")
print(json.dumps({
    "n": st["n"], "elapsedMs": st["elapsedMs"], "skips": st["skip"],
    "responses": st["all"]["codes"], **counts[0],
}))
for row in sorted(windows, key=lambda x: x["slowest"]["ms"], reverse=True)[:12]:
    print(json.dumps({
        "sec": round((row["at"]-st["t0"])/1000, 3),
        "sample": {k: round(v, 2) if isinstance(v, float) else v for k, v in row["slowest"].items()},
        "windowSkips": row["skipCount"], "windowOver250ms": row["over250"],
    }))
