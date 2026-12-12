"""Condense a bounded LAN57 entry/route benchmark; no trace or identities saved."""
import json, math, sys
from collections import defaultdict
from pathlib import Path


def percentile(values, q):
    return values[max(0, math.ceil(len(values) * q) - 1)] if values else 0


def timing(values):
    values = sorted(values)
    return {
        "n": len(values),
        "p50": round(percentile(values, .5), 2),
        "p95": round(percentile(values, .95), 2),
        "p99": round(percentile(values, .99), 2),
        "max": round(values[-1], 2) if values else 0,
        "total": round(sum(values), 2),
    }


def frame_stats(values):
    values = sorted(values)
    if not values:
        return None
    fps = lambda xs: 1000 * len(xs) / sum(xs)
    tail = lambda q: values[-max(1, math.ceil(len(values) * q)):]
    return dict(n=len(values), mean=round(fps(values), 2),
                low1=round(fps(tail(.01)), 2), low01=round(fps(tail(.001)), 2),
                p99=round(percentile(values, .99), 2),
                ge50=sum(value >= 49.9 for value in values))


def run_summary(run):
    times, phases, slow = defaultdict(list), defaultdict(list), defaultdict(int)
    start, reveal, move, moved = (run[k] for k in ("start", "reveal", "movement", "movementEnd"))
    for name, a, b, *detail in run["code"]:
        key = detail[0][0] if detail and isinstance(detail[0], list) else ""
        if name.startswith("Texture."):
            if not key.startswith("chunk-dungeon:"):
                continue
            name += (":flat" if key.endswith("-flat") else ":visible")
        stage = "entry" if a < reveal else "static" if a < move else "moving"
        times[stage + "/" + name].append(b - a)
    for a, b, tag in run["frames"]:
        stage = ("moving" if a >= move and b <= moved else
                 "static" if a >= reveal + 2500 and b <= move else None)
        if stage:
            phases[stage].append(b - a)
        if stage == "moving" and b - a >= 49.9:
            for name in {"ChunkWorld.load", "ChunkWorld.prefetchSlice", "Texture.createCanvas", "Texture.addImage",
                         "CanvasTexture.refresh"}:
                if any(row[0] == name and row[1] < b and row[2] > a and row[2] - row[1] >= 1
                       for row in run["code"]):
                    slow[name] += 1
    return dict(frames={k: frame_stats(v) for k, v in phases.items()}, slowMovingOverlap=slow,
                revealMs=round(reveal-start, 2), travelMs=round(moved-move, 2), sprites=run["art"],
                counters={k: timing(v) for k, v in times.items()}, route=run["positions"])

pooled = defaultdict(lambda: defaultdict(list))
work = defaultdict(lambda: defaultdict(list))
overlaps = defaultdict(lambda: defaultdict(int))
for filename in sys.argv[1:]:
    name = Path(filename).stem
    data = json.loads(Path(filename).read_text())
    runs = [run_summary(r) for r in data["runs"]]
    print(json.dumps({"run": name, "samples": runs}))
    for run, summary in zip(data["runs"], runs):
        group = name[0]
        for a,b,_ in run["frames"]:
            if a >= run["movement"] and b <= run["movementEnd"]:
                pooled[group]["moving"].append(b-a)
            elif a >= run["reveal"]+2500 and b <= run["movement"]:
                pooled[group]["static"].append(b-a)
        for k,v in summary["counters"].items():
            work[group][k].append(v)
        for k,v in summary["slowMovingOverlap"].items():
            overlaps[group][k] += v
for group, phases in pooled.items():
    print(json.dumps({
        "build":group,"pooled": {p:frame_stats(xs) for p,xs in phases.items()},
        "slowMovingOverlap":overlaps[group],
        "work":{k:[sum(x["n"] for x in vs),max(x["max"] for x in vs),round(sum(x["total"] for x in vs),2)] for k,vs in work[group].items()}
    }))
