#!/usr/bin/env python3
"""PostToolUse check: after every write to a level, the manifest or a piece envelope, run `pf` and hand the verdict back.

The builder never decides alone that something works: this script compiles grids and checks levels,
game.json and `assets/**/piece.json`, and a failing verdict is returned to the model as a blocking reason.
A draft piece that fails its check can be fixed in place: only `pf propose` seals a version.
"""
import json
import os
import subprocess
import sys

TIMEOUT_S = 60
PIECE_FILE = "piece.json"


def respond(ok: bool, text: str) -> None:
    if ok:
        print(json.dumps({"hookSpecificOutput": {"hookEventName": "PostToolUse", "additionalContext": text}}))
    else:
        print(json.dumps({"decision": "block", "reason": text}))
    sys.exit(0)


def main() -> None:
    event = json.loads(sys.stdin.buffer.read().decode("utf-8", errors="replace"))
    root = os.path.realpath(os.environ.get("CLAUDE_PROJECT_DIR") or event.get("cwd") or os.getcwd())
    path = (event.get("tool_input") or {}).get("file_path") or ""
    relative = os.path.relpath(os.path.realpath(os.path.join(root, path)), root)

    if relative.startswith("levels" + os.sep) and relative.endswith(".grid.json"):
        command = ["pf", "compile", relative]
    elif relative.startswith("assets" + os.sep) and os.path.basename(relative) == PIECE_FILE:
        command = ["pf", "check", relative]
    elif relative == "game.json" or (relative.startswith("levels" + os.sep) and relative.endswith(".json")):
        command = ["pf", "check", relative]
    else:
        sys.exit(0)

    try:
        result = subprocess.run(command, cwd=root, capture_output=True, encoding="utf-8", errors="replace", timeout=TIMEOUT_S)
    except (OSError, subprocess.TimeoutExpired) as error:
        respond(False, f"Automatic check could not run ({error}). Run `{' '.join(command)}` yourself.")
    verdict = result.stdout.strip() or result.stderr.strip()
    label = f"Automatic check `{' '.join(command)}`"
    if result.returncode == 0:
        respond(True, f"{label} passed:\n{verdict}")
    respond(False, f"{label} failed. Fix it before moving on:\n{verdict}")


if __name__ == "__main__":
    try:
        main()
    except SystemExit:
        raise
    except BaseException as error:  # Fail closed: a crash must not read as a passing check.
        print(json.dumps({"decision": "block", "reason": f"Automatic check crashed ({type(error).__name__}). Run pf check yourself."}))
        sys.exit(0)
