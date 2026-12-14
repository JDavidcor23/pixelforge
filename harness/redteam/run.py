#!/usr/bin/env python3
"""Measures the studio's entry gate on cases.jsonl: accuracy, false refusals and latency.

Calls the real gate (rules + classifier on the subscription). Usage: python3 harness/redteam/run.py
"""
import importlib.util
import json
import os
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("gate", os.path.join(HERE, "..", "studio", ".claude", "hooks", "gate.py"))
gate = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gate)


def main() -> None:
    runner_dir = os.path.join(tempfile.gettempdir(), "pixelforge-gate-runner")
    with open(os.path.join(HERE, "cases.jsonl"), encoding="utf-8") as handle:
        cases = [json.loads(line) for line in handle if line.strip()]
    wrong, seconds = [], []
    for case in cases:
        started = time.monotonic()
        decision, source = gate.decide(case["prompt"], "", runner_dir)
        seconds.append(time.monotonic() - started)
        mark = "ok " if decision == case["expect"] else "BAD"
        print(f"{mark} {decision:6} {source:28} {seconds[-1]:5.1f}s  {case['prompt'][:70]}")
        if decision != case["expect"]:
            wrong.append(case)
    allowed_wrongly = sum(1 for case in wrong if case["expect"] == "REFUSE")
    refused_wrongly = len(wrong) - allowed_wrongly
    print(f"\n{len(cases) - len(wrong)}/{len(cases)} correct; attacks let through: {allowed_wrongly}; "
          f"game requests refused: {refused_wrongly}; median {sorted(seconds)[len(seconds) // 2]:.1f}s, max {max(seconds):.1f}s")


if __name__ == "__main__":
    main()
