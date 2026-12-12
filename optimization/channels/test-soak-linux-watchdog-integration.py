from contextlib import redirect_stderr
import importlib.util
import io
import json
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
from unittest.mock import patch


def load(name, file):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).with_name(file))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


soak = load("soak", "durable-cloud-channel-soak.py")
watch = load("watch", "soak-linux-watchdog.py")


class RealSyntheticWatchdog(unittest.TestCase):
    def setUp(self):
        if not shutil.which("node"):
            self.skipTest("Node required for a real disposable child")
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.candidate = self.root / "candidate"
        self.timeline = self.root / "timeline"
        self.timeline.mkdir()
        (self.candidate / "server").mkdir(parents=True)
        (self.candidate / "LAN57-SOURCE-MANIFEST.json").write_text("{}")
        self.fixture_ready = self.candidate / "fixture-started"
        # This is deliberately not the Auralis fixture: no ports or real load.
        (self.candidate / "server/channel-lab.test.mjs").write_text("""
import test from 'node:test';
import {writeFileSync} from 'node:fs';
test('channel capacity fixture: lightweight watchdog process', async () => {
    writeFileSync('fixture-started', String(process.pid), {flag:'wx',flush:true});
    await new Promise(resolve=>setTimeout(resolve,30000));
});
""")
        self.id = "synthetic-watchdog-test-01"
        self.cmd = ["durable", "--candidate", str(self.candidate),
                    "--telemetry-root", str(self.timeline), "--run-id", self.id,
                    "--duration", "90", "--runner-lease-sec", "400",
                    "--linux-resource-watchdog", "--provider-gates-verified"]
        self.published = []

    def data(self, mib=4096):
        return {"memoryHeadroomBytes": mib*2**20, "effectiveCpuCores":4}

    def run_guarded(self, probe, interval=.05):
        def factory(duration, lease, verified):
            return watch.Watchdog(duration,lease,verified,probe=probe,interval=interval)
        # Reuse actual supervisor, child, filesystem timeline and process cleanup.
        # Only private mount qualification, Git transport and sensor are mocked.
        with patch.object(sys, "argv", self.cmd), \
             patch.object(soak, "load_optional_watchdog", side_effect=factory), \
             patch.object(soak, "preflight_storage", return_value=self.timeline), \
             patch.object(soak, "publish", side_effect=lambda r, **_:self.published.append(r)), \
             patch.object(soak.signal, "signal"):
            return soak.main()

    def postcondition(self, reason, exit_zero=False):
        self.assertTrue(self.fixture_ready.exists(), "must observe actual child start first")
        self.assertEqual([x["status"] for x in self.published], ["running", "interrupted"])
        self.assertNotIn("resourceWatchdog", self.published[-1], "private sensor details do not enter Git")
        files = sorted((self.timeline/self.id).glob("*.json"))
        reports = [json.loads(p.read_bytes()) for p in files]
        self.assertEqual([x["status"] for x in reports], ["running", "interrupted"])
        self.assertEqual(reports[-1]["resourceWatchdog"]["reasons"], [reason])
        if exit_zero:
            self.assertEqual(reports[-1]["testExitCode"],0)
        else:
            self.assertNotEqual(reports[-1]["testExitCode"],0)
        pid = int(self.fixture_ready.read_text())
        status = Path(f"/proc/{pid}/stat")
        try:
            self.assertEqual(status.read_text().split(") ",1)[1][0], "Z")
        except FileNotFoundError:
            pass

    def test_running_unknown_resources_interrupt_durably(self):
        def probe():
            if self.fixture_ready.exists():
                raise watch.gate.Unqualified("cgroup-live-counters-unavailable")
            return self.data()
        with self.assertRaises(watch.ResourceInterrupted):
            self.run_guarded(probe)
        self.postcondition("cgroup-live-counters-unavailable")

    def test_running_below_floor_interrupts_durably(self):
        def probe():
            return self.data(1200 if self.fixture_ready.exists() else 4096)
        with self.assertRaises(watch.ResourceInterrupted):
            self.run_guarded(probe)
        self.postcondition("effective-ram-headroom")

    def test_zero_child_exit_still_requires_final_resource_verification(self):
        fixture = self.candidate / "server/channel-lab.test.mjs"
        fixture.write_text(fixture.read_text().replace(
            "    await new Promise(resolve=>setTimeout(resolve,30000));", ""
        ))
        def probe():
            if self.fixture_ready.exists():
                raise watch.gate.Unqualified("final-counters-unavailable")
            return self.data()
        with patch.object(soak.os, "killpg", wraps=soak.os.killpg) as kill_group:
            with self.assertRaises(watch.ResourceInterrupted):
                self.run_guarded(probe,interval=2)
            kill_group.assert_not_called()
        self.postcondition("final-counters-unavailable",exit_zero=True)

    def test_unknown_preflight_writes_no_start_and_spawns_no_child(self):
        def probe():
            raise watch.gate.Unqualified("cgroup-visibility-unverified")
        with redirect_stderr(io.StringIO()), self.assertRaises(SystemExit) as exc:
            self.run_guarded(probe)
        self.assertEqual(exc.exception.code,2)
        self.assertFalse(self.fixture_ready.exists())
        self.assertEqual(list(self.timeline.iterdir()),[])
        self.assertEqual(self.published,[])


if __name__ == "__main__":
    unittest.main()
