#!/usr/bin/env python3
"""Summarize a sanitized LAN57 channel benchmark JSONL (no raw request payloads)."""
import argparse
from datetime import datetime
import json
from pathlib import Path
from statistics import median


def mib(value):
    return round(value / 2**20, 2)


def windows(records):
    """Report working RSS and coordinator live heap, not allocated/reclaimable totals."""
    ready = [row for row in records if row.get("kind") == "load"]
    if not ready:
        return None

    def rss(row):
        return mib(row["coordinator"]["rss"] + sum(worker["rss"] for worker in row["workers"] if worker))

    count = max(1, len(ready) // 4)
    start, end = [datetime.fromisoformat(x["ts"]) for x in (ready[0], ready[-1])]
    live_heap = [r["coordinator"].get("liveHeapMiB") for r in ready]
    return {
        "samples": len(ready),
        "sampleWindowSeconds": (end - start).total_seconds(),
        "rssMiB": [min(map(rss, ready)), median(map(rss, ready)), max(map(rss, ready))],
        "rssMiBQuarterMedians": [median(map(rss, ready[:count])), median(map(rss, ready[-count:]))],
        "coordinatorHeapMiBQuarterMedians": [
            median(values) if all(v is not None for v in values) else None
            for values in (live_heap[:count], live_heap[-count:])
        ],
        "coordinatorHeapMiBLast": live_heap[-1],
        "coordinatorRollingHttp5xxWindowMax": max(r["coordinator"].get("httpWindowErrors", 0) for r in ready)
        if all("httpWindowErrors" in r["coordinator"] for r in ready) else None,
    }


def compact(records):
    summary = {"measurementWindow": windows(records)}
    done = next((r for r in reversed(records) if r["kind"] == "completed-load"), None)
    if done:
        # Keep the test's reported state verbatim, but never export per-player positions/IDs.
        fields = (
            "clients durationMs updates skips faults p50 p95 p99 worst over250 driverLateP99 "
            "meanDecodedBytes attempts accepted hits skills skillEnd skillErrors stored potions respawns workerMetrics "
            "coordinatorRSSMiB coordinatorCorePercent memoryPreset minimumHostFreeMiB updatesPerSecond"
        ).split()
        summary["load"] = {key: done.get(key) for key in fields}
        if done["durationMs"]:
            summary["load"]["averageUpdatesPerSecond"] = round(done["updates"] * 1000 / done["durationMs"], 2)
    summary["postDisconnect"] = [{
        "phase": row["kind"], "online": row["online"],
        "activeWorldActors": [worker["active"] for worker in row["workers"] if worker],
        "rssMiB": mib(row["coordinator"]["rss"] + sum(worker["rss"] for worker in row["workers"] if worker)),
        "coordinatorHeapMiB": row["coordinator"].get("liveHeapMiB"),
    } for row in records if row["kind"].startswith("post-disconnect")]
    summary["testCompletedData"] = done is not None
    summary["monitorErrors"] = sum(row["kind"] == "monitor-error" for row in records)
    return summary


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("trace", type=Path)
    args = parser.parse_args()
    with args.trace.open(encoding="utf-8") as file:
        records = [json.loads(line) for line in file if line.strip()]
    print(json.dumps(compact(records), indent=2))
