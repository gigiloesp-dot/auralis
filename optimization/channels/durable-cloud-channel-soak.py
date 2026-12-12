#!/usr/bin/env python3
"""Run the isolated LAN57 100-client test with minute telemetry outside Git.

Requires a qualified runner, a private persistent mount, and gh auth.
Never use the working Windows server or the retired Dot runner.
"""
import argparse
import base64
import collections
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import signal
import subprocess
import sys
import tempfile
import time

REPO = "gigiloesp-dot/auralis"
BRANCH = "optimization/auralis-channels"
SAMPLES = ("idle", "entered", "load", "completed-load", "post-disconnect")
WALL_HEADROOM = 300
HEARTBEAT_SECONDS = 60
MAX_SNAPSHOTS = 70  # One hour plus setup/teardown + one terminal marker.


def checkpoint(trace, run_id, duration, started, wall_elapsed, exit_code, failure=None):
    counts = collections.Counter()
    first_load = last_load = last_sample = None
    peak_rss = 0
    peak_heap = 0
    result = {}
    detached = False
    for line in trace.splitlines(keepends=True):
        if not line.endswith("\n"):
            break  # Writer was interrupted during this append, ignore the unfinished last row.
        row = json.loads(line)
        kind = row.get("kind")
        if kind not in SAMPLES:
            continue
        counts[kind] += 1
        if kind == "load":
            first_load = first_load or row["ts"]
            last_load = row["ts"]
            mem = row["coordinator"]
            peak_rss = max(peak_rss, mem["rss"] + sum(w["rss"] for w in row["workers"] if w))
            peak_heap = max(peak_heap, mem.get("liveHeapMiB", 0))
            last_sample = {
                "coordinator": {key: mem[key] for key in (
                    "rss", "cpuUs", "liveHeapMiB", "httpWindowRequests", "httpWindowErrors", "httpWindowP95Ms"
                ) if key in mem},
                "workers": [{key: worker[key] for key in (
                    "active", "rss", "cpuUs", "ticks", "lateTicks", "loopP99Ms"
                ) if key in worker} for worker in row["workers"] if worker],
            }
        elif kind == "completed-load":
            result = {k: row[k] for k in (
                "clients", "durationMs", "updates", "skips", "p95", "p99", "worst", "over250",
                "meanDecodedBytes", "coordinatorCorePercent", "coordinatorRSSMiB", "stored"
            )}
            # No free-form fault text/session details; retain safe aggregate only.
            result["faultCount"] = sum(row["faults"].values())
            result["lateSkillClasses"] = len(row["skillEnd"])
        elif kind == "post-disconnect":
            detached = row["online"] == 0 and [w["active"] for w in row["workers"] if w] == [0, 0, 0]
    accepted = bool(
        exit_code == 0 and detached and counts["entered"] == 1 and counts["completed-load"] == 1
        and wall_elapsed >= duration and result.get("clients") == 100
        and result.get("durationMs") == duration * 1000
        and result.get("updates") == 200 * duration
        and result.get("skips") == 0 and result.get("faultCount") == 0
        and result.get("lateSkillClasses") == 6 and result.get("stored", 0) >= 100
    )
    status = failure or ("running" if exit_code is None else "passed" if accepted else "failed")
    return {
        "format": 1, "id": run_id, "status": status, "startedUtc": started,
        "durationTargetSec": duration, "wallElapsedSec": int(wall_elapsed),
        "testExitCode": exit_code, "firstSampleUtc": first_load, "lastSampleUtc": last_load,
        "samples": counts["load"], "peakSummedRssMiB": round(peak_rss / 2**20, 2),
        "peakCoordinatorUsedHeapMiB": peak_heap or None, "noActiveActorsAfterIdle": detached,
        "admitted": bool(counts["entered"]), "measurement": result or None, "lastSample": last_sample,
        "scope": "synthetic 100 clients, 3 channels, 4 maps, 500 ms polls; not true-client capacity",
    }


def valid_run_id(value):
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{15,55}", value):
        raise ValueError("Unsafe run ID")
    return value


def report_bytes(report):
    payload = (json.dumps(report, indent=2, allow_nan=False) + "\n").encode()
    if len(payload) > 4096:
        raise ValueError("Checkpoint exceeds 4 KiB")
    return payload


def fsync_directory(path):
    fd = os.open(path, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


class Timeline:
    """Atomic minute snapshots on an independently qualified persistent mount."""

    def __init__(self, root, run_id):
        self.folder = root / valid_run_id(run_id)
        self.folder.mkdir(mode=0o700)  # Existing run IDs are never resumed or overwritten.
        fsync_directory(root)
        self.next = 0

    def append(self, report):
        if self.next >= MAX_SNAPSHOTS:
            raise OSError("Telemetry snapshot limit reached")
        payload = report_bytes(report)
        target = self.folder / f"{self.next:03d}.json"
        fd, scratch = tempfile.mkstemp(prefix=".pending-", dir=self.folder)
        try:
            with os.fdopen(fd, "wb") as file:
                file.write(payload)
                file.flush()
                os.fsync(file.fileno())
            os.replace(scratch, target)
            fsync_directory(self.folder)
        finally:
            Path(scratch).unlink(missing_ok=True)
        self.next += 1


def preflight_storage(root, candidate, scratch):
    """Reject same scratch filesystem; mount lifetime/restore are verified separately."""
    root = root.resolve(strict=True)
    if not root.is_dir():
        raise OSError("Telemetry root is not a directory")
    if root.stat().st_dev in (candidate.stat().st_dev, scratch.stat().st_dev):
        raise OSError("Telemetry root must be on a separate persistent filesystem")
    matched = []
    for row in Path("/proc/self/mountinfo").read_text().splitlines():
        details, info = row.split(" - ", 1)
        mount_name = details.split()[4]
        mount_path = Path(re.sub(r"\\([0-7]{3})", lambda m: chr(int(m.group(1), 8)), mount_name))
        if root == mount_path or mount_path in root.parents:
            matched.append((len(mount_path.parts), info.split()[0]))
    if not matched or max(matched)[1] in {"tmpfs", "ramfs", "overlay", "rootfs"}:
        raise OSError("Telemetry mount is absent or ephemeral; use independently verified persistent storage")
    return root


def gh(args, body=None):
    return subprocess.run(
        ["gh", "api", "--hostname", "github.com", *args],
        input=None if body is None else json.dumps(body),
        capture_output=True, text=True, timeout=15, check=False,
    )


def publish(report, *, fresh=False):
    name = valid_run_id(report["id"])
    api = f"repos/{REPO}/contents/optimization/channels/soak-checkpoints/{name}.json"
    payload = report_bytes(report)
    old = gh([api, "-X", "GET", "-f", f"ref={BRANCH}"])
    body = {"branch": BRANCH, "message": f"LAN57 soak {name}: {report['status']}", "content": base64.b64encode(payload).decode()}
    if old.returncode == 0:
        current = json.loads(old.stdout)
        previous = json.loads(base64.b64decode(current["content"]))
        if fresh or previous["status"] != "running":
            raise RuntimeError("Checkpoint ID already exists or was finalized; choose a fresh ID")
        body["sha"] = current["sha"]
    elif "(HTTP 404)" not in old.stderr:
        raise RuntimeError("Could not read the previous checkpoint")
    saved = gh([api, "-X", "PUT", "--input", "-"], body)
    if saved.returncode or not json.loads(saved.stdout).get("commit", {}).get("sha"):
        raise RuntimeError("Checkpoint commit was not confirmed")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--candidate", required=True, type=Path)
    parser.add_argument("--run-id", required=True)
    parser.add_argument("--telemetry-root", required=True, type=Path,
                        help="Private mount verified recoverable after runner replacement")
    parser.add_argument("--duration", required=True, choices=[90, 1800, 3600], type=int)
    parser.add_argument("--runner-lease-sec", required=True, type=int,
                        help="Verified remaining lifetime of independent runner; never guess")
    args = parser.parse_args()
    if args.runner_lease_sec < args.duration + WALL_HEADROOM:
        parser.error("Runner lease is too short for setup, full measuring window and teardown")
    if os.name != "posix" or not (args.candidate / "LAN57-SOURCE-MANIFEST.json").is_file():
        parser.error("Use a source-verified sanitized Linux replay only")
    if not (args.candidate / "server/channel-lab.test.mjs").is_file():
        parser.error("Test fixture is missing")
    try:
        valid_run_id(args.run_id)
        telemetry_root = preflight_storage(args.telemetry_root, args.candidate, Path(tempfile.gettempdir()))
    except (OSError, ValueError) as err:
        parser.error(str(err))
    def interrupted(*_):
        raise KeyboardInterrupt('Benchmark supervisor was interrupted')
    signal.signal(signal.SIGTERM, interrupted)
    started = datetime.now(timezone.utc).isoformat()
    start = time.monotonic()
    with tempfile.TemporaryDirectory(prefix="lan57-durable-soak-") as workdir:
        traces = Path(workdir) / "trace.jsonl"
        def report(code=None, failure=None):
            content = traces.read_text(encoding="utf-8") if traces.exists() else ""
            return checkpoint(content, args.run_id, args.duration, started, time.monotonic()-start, code, failure)
        # Confirm both the private timeline and one Git start checkpoint before any load.
        timeline = Timeline(telemetry_root, args.run_id)
        initial = report()
        timeline.append(initial)
        publish(initial, fresh=True)
        env = {**{k:os.environ[k] for k in ('PATH', 'HOME', 'TMPDIR', 'TZ', 'LANG') if k in os.environ},
               "AURALIS_RUN_CHANNEL_LOAD": "1", "AURALIS_CHANNEL_FULL_GAMEPLAY": "1",
               "AURALIS_CHANNEL_STUDY_CHANNELS": "3", "AURALIS_CHANNEL_MIN_START_FREE_MIB": "3000",
               "AURALIS_CHANNEL_MIN_RUNNING_FREE_MIB": "1500", "AURALIS_CHANNEL_REQUIRE_DETACH": "1",
               "AURALIS_CHANNEL_PREPARED_HOMES_LAB": "1", "AURALIS_CHANNEL_SUSTAIN_LOAD": "1",
               "AURALIS_CHANNEL_LOAD_SECONDS": str(args.duration), "AURALIS_CHANNEL_STUDY_TRACE": str(traces),
               "AURALIS_CHANNEL_QUALIFIED_LOAD": "0"}
        # Node gets only the above explicit environment allowlist, not publisher credentials.
        with subprocess.Popen(
            ["node", "--test", "--test-reporter=tap", "--test-name-pattern=^channel capacity fixture:",
             "server/channel-lab.test.mjs"], cwd=args.candidate, env=env, start_new_session=True,
        ) as process:
            misses = 0
            try:
                while process.poll() is None:
                    try:
                        process.wait(timeout=HEARTBEAT_SECONDS)
                    except subprocess.TimeoutExpired:
                        try:
                            timeline.append(report())
                            misses = 0
                        except (OSError, ValueError):
                            misses += 1
                            print("Private telemetry unavailable; will retry", file=sys.stderr)
                            if misses >= 2:
                                raise RuntimeError("Lost durable storage twice; stop this benchmark")
            except BaseException:
                # A startup or checkpoint failure must not leave the synthetic processes behind.
                try:
                    os.killpg(process.pid, signal.SIGTERM)
                except ProcessLookupError:
                    pass
                try:
                    process.wait(timeout=15)
                except subprocess.TimeoutExpired:
                    os.killpg(process.pid, signal.SIGKILL)
                    process.wait()
                interrupted_result = report(process.returncode, "interrupted")
                try:
                    timeline.append(interrupted_result)
                except (OSError, ValueError):
                    print("Private telemetry unavailable for terminal snapshot", file=sys.stderr)
                try:
                    publish(interrupted_result)
                except (RuntimeError, subprocess.TimeoutExpired):
                    print("Git start checkpoint is stale; this run did not complete", file=sys.stderr)
                raise
            final = report(process.returncode)
        timeline.append(final)
        publish(final)
        return 0 if final["status"] == "passed" else 1


if __name__ == "__main__":
    sys.exit(main())
