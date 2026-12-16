#!/usr/bin/env python3
"""Reject accidental backup/test outputs and oversized files in newly changed Git paths."""
import argparse
import pathlib
import re
import subprocess
import sys

POLICY_BASELINE = "29d701d27a6ecda00d7623de1ef5a5b4317c1422"
CAP_BYTES = 50 * 1024**2
BANNED_DIRS = {"backup", "backups", ".backup", ".backups", "work", "node_modules",
               "playwright-report", "test-results", ".cache", "coverage", "tmp"}
BACKUP = re.compile(r"(?:^|[._-])(?:backup|snapshot|rollback)(?:[._-]|$)", re.I)
ARCHIVE = (".zip", ".7z", ".tar", ".tgz", ".tar.gz", ".rar", ".gz", ".zst", ".bak")
LFS_PREFIX = b"version https://git-lfs.github.com/spec/v1\n"

def git(*args):
    return subprocess.check_output(["git", *args])

def decision(path, spec):
    parts = path.split("/")
    filename = parts[-1].lower()
    if any(p.lower() in BANNED_DIRS for p in parts[:-1]):
        return "temporary or backup folder"
    if filename.endswith((".log", ".tmp", ".bak", ".sqlite", ".sqlite3", ".db")):
        return "local log, temporary file, backup or database"
    if filename.endswith(ARCHIVE) and BACKUP.search(filename):
        return "backup archive"
    size = int(git("cat-file", "-s", spec))
    if size > CAP_BYTES:
        return "blob exceeds 50 MiB"
    if size < 2048:
        blob = git("cat-file", "blob", spec)
        if blob.startswith(LFS_PREFIX):
            match = re.search(rb"(?m)^size (\d+)$", blob)
            if not match or int(match[1]) > CAP_BYTES:
                return "invalid or oversized Git LFS pointer"
    return None

def is_ancestor(old, new):
    probe = subprocess.run(["git", "merge-base", "--is-ancestor", old, new], capture_output=True)
    if probe.returncode in (0, 1):
        return probe.returncode == 0
    raise RuntimeError(probe.stderr.decode(errors="replace"))

def policy_base(base, head):
    # A branch with no common policy ancestry must keep its normal PR comparison.
    # An absent baseline object is expected on unrelated repos, not a bypass.
    exists = subprocess.run(["git", "cat-file", "-e", POLICY_BASELINE + "^{commit}"],
                            capture_output=True).returncode == 0
    if exists and is_ancestor(POLICY_BASELINE, head) and is_ancestor(base, POLICY_BASELINE):
        return POLICY_BASELINE
    return base

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--staged", action="store_true")
    mode.add_argument("--head")
    parser.add_argument("--base")
    args = parser.parse_args()
    if args.staged and args.base or args.head and not args.base:
        parser.error("--head requires --base; --staged must be used alone")
    if args.head:
        for commit in (args.base, args.head):
            if not re.fullmatch(r"[a-fA-F0-9]{40}", commit):
                parser.error("base and head must be full commit SHAs")
            git("cat-file", "-e", commit + "^{commit}")
        base = git("merge-base", args.base, args.head).decode().strip()
        base = policy_base(base, args.head)
        paths = git("diff", "--no-renames", "--diff-filter=AMT", "--name-only", "-z", base, args.head, "--")
        source = args.head + ":"
    else:
        paths = git("diff", "--cached", "--no-renames", "--diff-filter=AMT", "--name-only", "-z", "--")
        source = ":"
    errors = 0
    for name in paths.split(b"\0"):
        if not name:
            continue
        path = name.decode(sys.getfilesystemencoding(), errors="surrogateescape")
        if reason := decision(path, source + path):
            errors += 1
            print(f"{path!r}: {reason}", file=sys.stderr)
    print(f"Storage policy: {errors} finding(s).")
    return int(bool(errors))

if __name__ == "__main__":
    sys.exit(main())
