from datetime import datetime, timezone
import importlib.util
import json
from pathlib import Path
import subprocess
import unittest
from unittest.mock import patch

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

if __name__ == "__main__":
    unittest.main()
