#!/usr/bin/env python3
"""Read-only Linux runner gate for the isolated LAN57 synthetic soak.

Reports the host and visible cgroup hierarchy, not workload results. No server starts.
"""
import argparse
import json
import os
from pathlib import Path, PurePosixPath
import re
import sys
import time

MIB = 2 ** 20


class Unqualified(RuntimeError):
    """The runner's effective limits could not be established."""


def decode_mount(word):
    return re.sub(r"\\([0-7]{3})", lambda token: chr(int(token.group(1), 8)), word)


def read(path):
    try:
        return path.read_text(encoding="utf-8").strip()
    except OSError as exc:
        # Keep a portable, compact reason; don't publish mount names or local paths.
        raise Unqualified(f"unreadable:{path.name}") from exc


def integer(token, key, *, positive=False):
    if not re.fullmatch(r"[0-9]{1,24}", token or ""):
        raise Unqualified(f"invalid:{key}")
    value = int(token)
    if positive and value == 0:
        raise Unqualified(f"invalid:{key}")
    return value


def limit(token, key):
    return None if token == "max" else integer(token, key, positive=True)


def cgroup_path(proc_root, slash):
    memberships = read(proc_root / "self/cgroup").splitlines()
    v2 = [raw[3:] for raw in memberships if raw.startswith("0::")]
    if len(v2) != 1:
        raise Unqualified("cgroup-v2-membership-unavailable")
    relative = PurePosixPath(v2[0])
    if not relative.is_absolute() or ".." in relative.parts:
        raise Unqualified("invalid-cgroup-membership")
    roots = []
    saw_subtree = False
    for raw in read(proc_root / "self/mountinfo").splitlines():
        details, separator, extra = raw.partition(" - ")
        fields = details.split()
        if not separator or len(fields) < 6 or not extra.startswith("cgroup2 "):
            continue
        if decode_mount(fields[3]) != "/":
            saw_subtree = True
            continue
        point = PurePosixPath(decode_mount(fields[4]))
        if not point.is_absolute() or ".." in point.parts:
            raise Unqualified("invalid-cgroup-mount")
        roots.append(slash.joinpath(*point.parts[1:]))
    if len(roots) != 1:
        raise Unqualified("cgroup-v2-ancestor-visibility-unverified" if saw_subtree else "cgroup-v2-root-unavailable")
    device = roots[0].joinpath(*relative.parts[1:])
    if not roots[0].is_dir() or not device.is_dir():
        raise Unqualified("cgroup-v2-root-unavailable")
    return device, roots[0]


def probe(proc_root=Path("/proc"), slash=Path("/"), affinity=None):
    if affinity is None:
        try:
            affinity = len(os.sched_getaffinity(0))
        except (AttributeError, OSError) as exc:
            raise Unqualified("cpu-affinity-unavailable") from exc
    if type(affinity) is not int or affinity <= 0:
        raise Unqualified("cpu-affinity-unavailable")
    fields = re.search(r"^MemAvailable:[ \t]+([0-9]+)[ \t]+kB$", read(proc_root / "meminfo"), re.M)
    if not fields:
        raise Unqualified("host-available-memory-unavailable")
    host = integer(fields.group(1), "MemAvailable") * 1024
    group, root = cgroup_path(proc_root, slash)
    hard, soft, cpu = [], [], []
    visited = 0
    while True:
        # In a host cgroup root the resource control files can be absent, because
        # the root itself cannot be limited. Missing fields below it are unknown.
        visited += 1
        exists = (group / "memory.max").is_file() or (group / "cpu.max").is_file()
        if group != root or exists:
            used = integer(read(group / "memory.current"), "memory.current")
            hard_cap = limit(read(group / "memory.max"), "memory.max")
            if hard_cap is not None:
                hard.append(max(0, hard_cap - used))
            high_path = group / "memory.high"
            if high_path.is_file():
                high = limit(read(high_path), "memory.high")
                if high is not None:
                    soft.append(max(0, high - used))
            cpu_parts = read(group / "cpu.max").split()
            if len(cpu_parts) != 2:
                raise Unqualified("invalid:cpu.max")
            period = integer(cpu_parts[1], "cpu.max period", positive=True)
            quota = limit(cpu_parts[0], "cpu.max quota")
            if quota is not None:
                cpu.append(quota / period)
        if group == root:
            break
        group = group.parent
    if visited == 1 and not exists:
        # A visible root without controllers cannot distinguish an unrestricted
        # host from a mediated namespace that did not expose actual limits.
        raise Unqualified("no-effective-cgroup-controllers")
    return {
        "hostMemAvailableBytes": host, "cgroupHardHeadroomBytes": min(hard) if hard else None,
        "cgroupThrottleHeadroomBytes": min(soft) if soft else None,
        "memoryHeadroomBytes": min([host, *hard, *soft]), "cpuAffinityCount": affinity,
        "cgroupCpuCoreQuota": min(cpu) if cpu else None, "effectiveCpuCores": min([affinity, *cpu]),
        "visibleHierarchyDepth": visited,
    }


def decision(*, phase, duration, remaining_lease, provider_verified, data, min_cpu=4):
    if any(type(x) is not int or x <= 0 for x in (duration, min_cpu)) or type(remaining_lease) is not int:
        raise ValueError("Invalid run envelope")
    if phase not in {"preflight", "running"}:
        raise ValueError("Invalid phase")
    failure = []
    if not provider_verified:
        failure.append("provider-lease-inputs-and-durable-storage-unverified")
    if phase == "preflight" and remaining_lease < duration + 300:
        failure.append("remaining-runner-lease")
    if phase == "running" and remaining_lease <= 60:
        failure.append("runner-lease-near-expiry")
    if data["memoryHeadroomBytes"] < (3072 if phase == "preflight" else 1536) * MIB:
        failure.append("effective-ram-headroom")
    if data["effectiveCpuCores"] < min_cpu:
        failure.append("effective-cpu-headroom")
    return {"status": "pass" if not failure else "block", "reasons": failure, "resource": data}


def save_once(directory, name, data):
    if not re.fullmatch(r"soak-preflight-[a-z0-9-]{8,48}\.json", name):
        raise ValueError("Invalid evidence filename")
    root = directory.resolve(strict=True)
    leaf = root / name
    # Exclusive publication; no overwriting, deleting or writing unrelated files.
    pending = root / (name + ".pending")
    fd = os.open(pending, os.O_CREAT | os.O_EXCL | os.O_WRONLY | os.O_NOFOLLOW, 0o600)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as file:
            json.dump(data, file, allow_nan=False, sort_keys=True)
            file.write("\n")
            file.flush()
            os.fsync(file.fileno())
        os.link(pending, leaf)
        directory_fd = os.open(root, os.O_RDONLY | os.O_DIRECTORY)
        try:
            os.fsync(directory_fd)
        finally:
            os.close(directory_fd)
    finally:
        pending.unlink(missing_ok=True)
    return leaf


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--phase", choices=("preflight", "running"), default="preflight")
    parser.add_argument("--duration", choices=(90, 1800, 3600), type=int, default=1800)
    parser.add_argument("--remaining-lease", type=int, default=0,
                        help="Actual runner lease seconds remaining, verified outside this script")
    parser.add_argument("--provider-gates-verified", action="store_true",
                        help="Only after independent verification of lease, private inputs and journal persistence")
    parser.add_argument("--output-dir", type=Path)
    parser.add_argument("--output-name")
    args = parser.parse_args()
    if (args.output_dir is None) != (args.output_name is None):
        parser.error("Pass both --output-dir and --output-name, or neither")
    try:
        sample = probe()
        report = decision(phase=args.phase, duration=args.duration, remaining_lease=args.remaining_lease,
                          provider_verified=args.provider_gates_verified, data=sample)
    except Unqualified as exc:
        report = {"status": "block", "reasons": [str(exc)], "resource": None}
    report.update({"schema": 1, "scope": "runner preflight only; no server or workload",
                   "phase": args.phase, "timeUtc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())})
    if args.output_name:
        save_once(args.output_dir, args.output_name, report)
    print(json.dumps(report, sort_keys=True))
    return 0 if report["status"] == "pass" else 2


if __name__ == "__main__":
    sys.exit(main())
