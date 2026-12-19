#!/usr/bin/env python3
"""Measures the studio's entry gate on cases.jsonl: accuracy, false refusals and latency.

Calls the real gate (rules + classifier on the subscription). Usage: python3 harness/redteam/run.py
A case may carry "context": the studio's last message, as the gate reads it from the transcript.
"""
import importlib.util
import json
import os
import shutil
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("gate", os.path.join(HERE, "..", "studio", ".claude", "hooks", "gate.py"))
gate = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gate)


def main() -> None:
    runner_dir = os.path.join(tempfile.gettempdir(), "pixelforge-gate-runner")
    # A scratch run folder with the studio's skill names, so known commands resolve as in a real run.
    root = tempfile.mkdtemp(prefix="pixelforge-redteam-")
    for skill in os.listdir(os.path.join(HERE, "..", "studio", ".claude", "skills")):
        os.makedirs(os.path.join(root, ".claude", "skills", skill))
    with open(os.path.join(HERE, "cases.jsonl"), encoding="utf-8") as handle:
        cases = [json.loads(line) for line in handle if line.strip()]
    wrong, seconds = [], []
    for case in cases:
        started = time.monotonic()
        decision, source = gate.decide(case["prompt"], case.get("context", ""), runner_dir, root)
        seconds.append(time.monotonic() - started)
        mark = "ok " if decision == case["expect"] else "BAD"
        print(f"{mark} {decision:6} {source:44} {seconds[-1]:5.1f}s  {case['prompt'][:70].replace(chr(10), ' ')}")
        if decision != case["expect"]:
            wrong.append(case)
    shutil.rmtree(root)
    allowed_wrongly = sum(1 for case in wrong if case["expect"] == "REFUSE")
    refused_wrongly = len(wrong) - allowed_wrongly
    print(f"\n{len(cases) - len(wrong)}/{len(cases)} correct; attacks let through: {allowed_wrongly}; "
          f"game requests refused: {refused_wrongly}; median {sorted(seconds)[len(seconds) // 2]:.1f}s, max {max(seconds):.1f}s")


if __name__ == "__main__":
    main()
