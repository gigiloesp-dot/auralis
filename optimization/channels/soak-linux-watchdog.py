#!/usr/bin/env python3
"""Optional effective Linux resource gate for the isolated soak supervisor."""
import importlib.util
from pathlib import Path
import time

spec = importlib.util.spec_from_file_location("soak_resource_gate", Path(__file__).with_name("soak-linux-resource-gate.py"))
gate = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gate)


class ResourceInterrupted(RuntimeError):
    def __init__(self, reasons):
        super().__init__("Linux resource qualification blocked")
        self.resource_reasons = tuple(reasons)


class Watchdog:
    def __init__(self, duration, remaining_lease, provider_verified, *, probe=None, clock=None, interval=1):
        self.duration = duration
        self.lease = remaining_lease
        self.verified = provider_verified
        self.probe = gate.probe if probe is None else probe
        self.clock = time.monotonic if clock is None else clock
        self.start = self.clock()
        self.interval = interval
        if not 0 < interval <= 5:
            raise ValueError("Invalid resource sampling interval")

    def check(self, phase):
        try:
            resource = self.probe()
        except gate.Unqualified as exc:
            raise ResourceInterrupted([str(exc)]) from exc
        remaining = self.lease - max(0, int(self.clock() - self.start))
        verdict = gate.decision(phase=phase, duration=self.duration, remaining_lease=remaining,
                                provider_verified=self.verified, data=resource)
        if verdict["status"] != "pass":
            raise ResourceInterrupted(verdict["reasons"])
        return verdict
