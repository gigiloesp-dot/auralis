from datetime import datetime, timezone
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import MagicMock, patch

spec = importlib.util.spec_from_file_location("soak", Path(__file__).with_name("durable-cloud-channel-soak.py"))
soak = importlib.util.module_from_spec(spec)
spec.loader.exec_module(soak)


def trace(*records):
    return "".join(json.dumps(record) + "\n" for record in records)


def completed():
    return dict(kind="completed-load", clients=100, durationMs=1800000, updates=360000,
                skips=0, p95=12, p99=28, worst=160, over250=0, meanDecodedBytes=14000,
                coordinatorCorePercent=40, coordinatorRSSMiB=260, stored=192,
                faults={}, skillEnd={str(i):1 for i in range(6)})


def snapshot(body, code, elapsed=1900, failure=None):
    return soak.checkpoint(body, "synthetic-run-123456", 1800, "2026-01-01T00:00:00Z", elapsed, code, failure)


class CheckpointTests(unittest.TestCase):
    def setUp(self):
        self.admit = dict(kind="entered")
        self.detach = dict(kind="post-disconnect", online=0,
                           workers=[{"active":0}, {"active":0}, {"active":0}, None, None])

    def test_abort_and_partial_jsonl_never_pass(self):
        row = dict(kind="load", ts="2026-01-01T00:02:00Z", coordinator=dict(rss=2**20, liveHeapMiB=77),
                   workers=[dict(rss=2**20), None])
        body = trace(self.admit, row) + '{"kind":"load"'
        running = snapshot(body, None, 120)
        self.assertEqual(running["status"], "running")
        self.assertEqual(running["samples"], 1)
        self.assertEqual(running["peakSummedRssMiB"], 2)
        self.assertEqual(snapshot(body, 137, 120, "interrupted")["status"], "interrupted")
        self.assertEqual(snapshot(body, 0, 120)["status"], "failed")

    def test_only_completed_positive_exit_with_detach_and_expected_coverage_passes(self):
        final = trace(self.admit, completed(), self.detach)
        self.assertEqual(snapshot(final, 0)["status"], "passed")
        self.assertEqual(snapshot(final, 137)["status"], "failed")
        self.assertEqual(snapshot(final, 0, 1770)["status"], "failed")
        self.assertEqual(snapshot(trace(self.admit, completed()), 0)["status"], "failed")
        bad = completed()
        bad["skips"] = 1
        self.assertEqual(snapshot(trace(self.admit, bad, self.detach), 0)["status"], "failed")

    @patch.object(soak, "gh")
    def test_first_and_following_publish_are_same_file_and_branch(self, gh):
        report = snapshot("", None, 0)
        gh.side_effect = [
            subprocess.CompletedProcess([], 1, "", "gh: Not Found (HTTP 404)"),
            subprocess.CompletedProcess([], 0, '{"commit":{"sha":"first"}}', ""),
            subprocess.CompletedProcess([], 0, json.dumps({
                "content":soak.base64.b64encode(json.dumps(report).encode()).decode(), "sha":"firstblob"}), ""),
            subprocess.CompletedProcess([], 0, '{"commit":{"sha":"second"}}', ""),
        ]
        soak.publish(report, fresh=True)
        soak.publish(snapshot(trace(self.admit), None, 125))
        first, second = [gh.call_args_list[i] for i in (1, 3)]
        self.assertEqual(first.args[0], second.args[0])
        self.assertEqual(second.args[1]["branch"], "optimization/auralis-channels")
        self.assertEqual(second.args[1]["sha"], "firstblob")
        self.assertEqual(json.loads(soak.base64.b64decode(second.args[1]["content"]))["wallElapsedSec"], 125)

    @patch.object(soak, "gh")
    def test_duplicate_run_id_never_restarts_or_overwrites(self, gh):
        row = {"status":"running"}
        gh.return_value = subprocess.CompletedProcess([], 0, json.dumps({
            "content":soak.base64.b64encode(json.dumps(row).encode()).decode(), "sha":"old"}), "")
        with self.assertRaises(RuntimeError):
            soak.publish(snapshot("", None, 0), fresh=True)
        gh.assert_called_once()

    def test_timeline_preserves_prior_samples_and_duplicate_id_is_refused(self):
        with tempfile.TemporaryDirectory() as work:
            root = Path(work)
            first = snapshot("", None, 0)
            timeline = soak.Timeline(root, first["id"])
            timeline.append(first)
            timeline.append(snapshot(trace(self.admit), None, 61))
            self.assertEqual([p.name for p in sorted(timeline.folder.iterdir())], ["000.json", "001.json"])
            self.assertEqual(json.loads((timeline.folder/"001.json").read_text())["wallElapsedSec"], 61)
            with self.assertRaises(FileExistsError):
                soak.Timeline(root, first["id"])
            self.assertEqual(json.loads((timeline.folder/"000.json").read_text()), first)

    def test_child_exit_does_not_remove_written_checkpoints(self):
        with tempfile.TemporaryDirectory() as work:
            runner = """
import importlib.util
import os
from pathlib import Path
import sys
spec = importlib.util.spec_from_file_location('soak', sys.argv[1])
soak = importlib.util.module_from_spec(spec)
spec.loader.exec_module(soak)
timeline = soak.Timeline(Path(sys.argv[2]), 'synthetic-child-crash')
timeline.append({"status":"running", "wallElapsedSec":0})
timeline.append({"status":"running", "wallElapsedSec":60})
os._exit(137)
"""
            result = subprocess.run([sys.executable, "-B", "-c", runner, str(spec.origin), work])
            self.assertEqual(result.returncode, 137)
            files = sorted((Path(work)/"synthetic-child-crash").glob("*.json"))
            self.assertEqual([json.loads(p.read_text())["wallElapsedSec"] for p in files], [0, 60])
            self.assertTrue(all(json.loads(p.read_text())["status"] == "running" for p in files))

    def test_reject_same_scratch_filesystem(self):
        with tempfile.TemporaryDirectory() as work:
            root = Path(work)
            with self.assertRaisesRegex(OSError, "separate persistent"):
                soak.preflight_storage(root, root, root)

    def test_supervisor_heartbeat_never_commits_to_git(self):
        with tempfile.TemporaryDirectory() as work:
            base = Path(work)
            candidate = base / "candidate"
            mount = base / "mount"
            (candidate / "server").mkdir(parents=True)
            (candidate / "server/channel-lab.test.mjs").touch()
            (candidate / "LAN57-SOURCE-MANIFEST.json").touch()
            mount.mkdir()
            process = MagicMock(returncode=1)
            process.__enter__.return_value = process
            process.poll.side_effect = [None, None, 1]
            process.wait.side_effect = [subprocess.TimeoutExpired("synthetic", 60)] * 2
            run_id = "synthetic-supervisor-999"
            argv = ["soak", "--candidate", str(candidate), "--telemetry-root", str(mount),
                    "--run-id", run_id, "--duration", "1800", "--runner-lease-sec", "2100"]
            with patch.object(sys, "argv", argv), patch.object(soak, "preflight_storage", return_value=mount), \
                 patch.object(soak.signal, "signal"), patch.object(soak, "publish") as publish, \
                 patch.object(soak.subprocess, "Popen", return_value=process):
                self.assertEqual(soak.main(), 1)
            self.assertEqual([call.args[0]["status"] for call in publish.call_args_list], ["running", "failed"])
            self.assertEqual(
                [json.loads(p.read_text())["status"] for p in sorted((mount/run_id).glob("*.json"))],
                ["running", "running", "running", "failed"],
            )

if __name__ == "__main__":
    unittest.main()
