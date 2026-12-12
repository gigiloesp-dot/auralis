import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location("gate", Path(__file__).with_name("soak-linux-resource-gate.py"))
gate = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gate)
MIB = gate.MIB


class RunnerGate(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.proc = self.root / "proc"
        (self.proc / "self").mkdir(parents=True)
        self.group = self.root / "sys/fs/cgroup fixture"
        self.group.mkdir(parents=True)
        (self.proc / "meminfo").write_text("MemTotal: 16777216 kB\nMemAvailable: 15500000 kB\n")
        (self.proc / "self/cgroup").write_text("0::/parent/job\n")
        self.mount("/")
        self.node("parent", 8192, 1024, 8192, "800000 100000")
        self.node("parent/job", 8192, 512, None, "max 100000")

    def mount(self, sub):
        (self.proc / "self/mountinfo").write_text(
            f"31 25 0:28 {sub} /sys/fs/cgroup\\040fixture rw - cgroup2 cgroup rw\n"
        )

    def node(self, child, hard, used, soft, cpu):
        p = self.group / child
        p.mkdir(exist_ok=True, parents=True)
        values = {"memory.current": str(used * MIB), "cpu.max": cpu,
                  "memory.max": "max" if hard is None else str(hard * MIB),
                  "memory.high": "max" if soft is None else str(soft * MIB)}
        for name, value in values.items():
            (p/name).write_text(value)

    def test_nested_cpu_quota_and_throttle_limit(self):
        self.node("parent", 8192, 6500, 7168, "250000 100000")
        s = gate.probe(self.proc, self.root, affinity=12)
        self.assertEqual(s["cgroupHardHeadroomBytes"], 1692 * MIB)
        self.assertEqual(s["cgroupThrottleHeadroomBytes"], 668 * MIB)
        self.assertEqual(s["memoryHeadroomBytes"], 668*MIB)
        self.assertEqual(s["effectiveCpuCores"], 2.5)
        self.assertEqual(s["visibleHierarchyDepth"], 3)

    def test_leaf_oom_limit_beats_host_free(self):
        self.node("parent/job", 2048, 512, None, "max 100000")
        s = gate.probe(self.proc, self.root, affinity=4)
        self.assertGreater(s["hostMemAvailableBytes"], 10000*MIB)
        self.assertEqual(s["memoryHeadroomBytes"], 1536*MIB)
        kw = dict(duration=1800, remaining_lease=2400, provider_verified=True, data=s)
        self.assertEqual(gate.decision(phase="preflight", **kw)["reasons"], ["effective-ram-headroom"])
        self.assertEqual(gate.decision(phase="running", **kw)["status"], "pass")

    def test_ancestor_visibility_and_missing_limit_fail_closed(self):
        self.mount("/tenant")
        with self.assertRaisesRegex(gate.Unqualified,"ancestor-visibility"):
            gate.probe(self.proc,self.root,affinity=4)
        self.mount("/")
        (self.group/"parent/job/cpu.max").unlink()
        with self.assertRaisesRegex(gate.Unqualified,"unreadable:cpu.max"):
            gate.probe(self.proc,self.root,affinity=4)

    def test_hidden_root_and_negative_counter_fail_closed(self):
        (self.proc/"self/cgroup").write_text("0::/\n")
        with self.assertRaisesRegex(gate.Unqualified,"no-effective"):
            gate.probe(self.proc,self.root,affinity=4)
        (self.proc/"self/cgroup").write_text("0::/parent/job\n")
        (self.group/"parent/job/memory.current").write_text("-1")
        with self.assertRaisesRegex(gate.Unqualified,"invalid:memory.current"):
            gate.probe(self.proc,self.root,affinity=4)

    def test_provider_and_real_lease_are_independent_gates(self):
        s = gate.probe(self.proc,self.root,affinity=8)
        kw = dict(phase="preflight", duration=1800, data=s)
        self.assertEqual(len(gate.decision(remaining_lease=500, provider_verified=False, **kw)["reasons"]), 2)
        self.assertEqual(gate.decision(remaining_lease=2100, provider_verified=True, **kw)["status"], "pass")
        r = gate.decision(phase="running", duration=1800, remaining_lease=45, provider_verified=True, data=s)
        self.assertEqual(r["reasons"], ["runner-lease-near-expiry"])

    def test_progress_append_only_and_crashed_stage_preserved(self):
        name = "soak-preflight-testgate01.json"
        report = {"status":"block","reasons":["synthetic"]}
        path = gate.save_once(self.root, name, report)
        self.assertEqual(json.loads(path.read_text()), report)
        with self.assertRaises(FileExistsError):
            gate.save_once(self.root, name, {"status":"pass"})
        self.assertEqual(json.loads(path.read_text()), report)
        self.assertFalse((self.root/(name+".pending")).exists())
        stale = self.root / "soak-preflight-testgate02.json.pending"
        stale.write_text("synthetic orphan")
        with self.assertRaises(FileExistsError):
            gate.save_once(self.root, "soak-preflight-testgate02.json", report)
        self.assertEqual(stale.read_text(), "synthetic orphan")


if __name__ == "__main__":
    unittest.main()
