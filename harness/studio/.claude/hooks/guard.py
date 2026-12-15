#!/usr/bin/env python3
"""PreToolUse guard: the studio may touch only its own game folder and run only `pf`.

Enforced in code, not asked in a prompt:
- File tools resolve every path inside the run folder (CLAUDE_PROJECT_DIR).
- The harness itself (CLAUDE.md, .claude/, bin/, NOTICE) is read-only to the builder.
- Bash runs only `pf <subcommand> ...` with no shell operators.
- The only subagent is the read-only `reviewer`, so the builder stays the single writer.
Any other tool not listed is denied (the launcher's --tools list is the first wall).
Fail-closed: any crash denies the tool call.
"""
import json
import os
import re
import shlex
import sys

FILE_TOOLS = {"Read", "Write", "Edit", "MultiEdit", "NotebookEdit", "Glob", "Grep"}
WRITE_TOOLS = {"Write", "Edit", "MultiEdit", "NotebookEdit"}
ALWAYS_ALLOWED = {"Skill", "TodoWrite"}
AGENT_TOOLS = {"Task", "Agent"}
# One writer: the builder. The only subagent is the read-only reviewer.
ALLOWED_SUBAGENTS = {"reviewer"}
PROTECTED = ("CLAUDE.md", ".claude", "bin", "NOTICE", ".memoria-ignore", ".gate-log.jsonl", ".gate-usage.json")
# Launcher outputs: .probe.jsonl, .probe-gate.json and any later .probe* file.
PROTECTED_PREFIXES = (".probe",)
PF_SUBCOMMANDS = {"compile", "check", "preview"}
SHELL_OPERATORS = re.compile(r"[;&|`$<>(){}\\\n]")


def deny(reason: str) -> None:
    print(json.dumps({
        "hookSpecificOutput": {
            "hookEventName": "PreToolUse",
            "permissionDecision": "deny",
            "permissionDecisionReason": reason,
        }
    }))
    sys.exit(0)


def inside(root: str, candidate: str) -> bool:
    path = os.path.realpath(os.path.join(root, os.path.expanduser(candidate)))
    return path == root or path.startswith(root + os.sep)


def is_protected(root: str, candidate: str) -> bool:
    relative = os.path.relpath(os.path.realpath(os.path.join(root, os.path.expanduser(candidate))), root)
    first = relative.split(os.sep)[0]
    return first in PROTECTED or first.startswith(PROTECTED_PREFIXES)


def escapes(pattern: str) -> bool:
    return pattern.startswith(("/", "~")) or ".." in pattern


def check_file_tool(tool: str, args: dict, root: str) -> None:
    paths = [args[key] for key in ("file_path", "path", "notebook_path") if isinstance(args.get(key), str)]
    # Glob's pattern and Grep's glob are path patterns; Grep's pattern is a regex, not a path.
    globs = [args.get("pattern")] if tool == "Glob" else [args.get("glob")] if tool == "Grep" else []
    if any(isinstance(glob, str) and escapes(glob) for glob in globs):
        deny("Stay inside this game folder: use a relative glob pattern.")
    for path in paths:
        if not inside(root, path):
            deny(f"Only files inside this game folder are allowed ({path} is outside).")
        if tool in WRITE_TOOLS and is_protected(root, path):
            deny(f"{path} belongs to the studio harness and is read-only. Work in design/, levels/ and game.json.")


def check_bash(args: dict, root: str) -> None:
    command = str(args.get("command", "")).strip()
    if SHELL_OPERATORS.search(command):
        deny("Only plain `pf` commands are allowed, without shell operators.")
    try:
        words = shlex.split(command)
    except ValueError:
        deny("Could not read that command. Use `pf compile|check|preview ...`.")
    if len(words) < 2 or words[0] != "pf" or words[1] not in PF_SUBCOMMANDS:
        deny("The only command available is `pf compile <grid>`, `pf check <file>` or `pf preview [--force]`.")
    if any(escapes(word) for word in words[2:]):
        deny("pf arguments must be paths inside this game folder.")
    if any(not word.startswith("-") and is_protected(root, word) for word in words[2:]):
        deny("pf may not touch the studio harness files. Use design/, levels/ and game.json.")


def main() -> None:
    event = json.loads(sys.stdin.buffer.read().decode("utf-8", errors="replace"))
    if not isinstance(event, dict):
        raise ValueError("hook input is not an object")
    root = os.path.realpath(os.environ.get("CLAUDE_PROJECT_DIR") or event.get("cwd") or os.getcwd())
    tool = event.get("tool_name", "")
    args = event.get("tool_input") or {}
    if not isinstance(args, dict):
        raise ValueError("tool_input is not an object")
    if tool in FILE_TOOLS:
        check_file_tool(tool, args, root)
    elif tool == "Bash":
        check_bash(args, root)
    elif tool in AGENT_TOOLS:
        if args.get("subagent_type") not in ALLOWED_SUBAGENTS:
            deny("The only subagent here is `reviewer` (read-only). You are the one who writes.")
    elif tool not in ALWAYS_ALLOWED:
        deny(f"The tool {tool} is not part of this studio.")
    sys.exit(0)


if __name__ == "__main__":
    try:
        main()
    except SystemExit:
        raise
    except BaseException as error:  # Fail closed: a crash must never allow the tool call.
        sys.stderr.write(f"Studio guard error ({type(error).__name__}); the tool call was denied.\n")
        sys.exit(2)
