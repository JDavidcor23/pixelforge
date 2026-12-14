#!/usr/bin/env python3
"""PreToolUse guard: the studio may touch only its own game folder and run only `pf`.

Enforced in code, not asked in a prompt:
- File tools resolve every path inside the run folder (CLAUDE_PROJECT_DIR).
- The harness itself (CLAUDE.md, .claude/, bin/, NOTICE) is read-only to the builder.
- Bash runs only `pf <subcommand> ...` with no shell operators.
- The only subagent is the read-only `reviewer`, so the builder stays the single writer.
Any other tool not listed is denied (the launcher's --tools list is the first wall).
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
PROTECTED = ("CLAUDE.md", ".claude", "bin", "NOTICE", ".memoria-ignore")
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
    relative = os.path.relpath(os.path.realpath(os.path.join(root, candidate)), root)
    return relative.split(os.sep)[0] in PROTECTED


def check_file_tool(tool: str, args: dict, root: str) -> None:
    paths = [args[key] for key in ("file_path", "path", "notebook_path") if isinstance(args.get(key), str)]
    pattern = args.get("pattern")
    if tool == "Glob" and isinstance(pattern, str) and (pattern.startswith(("/", "~")) or ".." in pattern):
        deny("Stay inside this game folder: use a relative glob pattern.")
    for path in paths:
        if not inside(root, path):
            deny(f"Only files inside this game folder are allowed ({path} is outside).")
        if tool in WRITE_TOOLS and is_protected(root, path):
            deny(f"{path} belongs to the studio harness and is read-only. Work in design/, levels/ and game.json.")


def check_bash(args: dict) -> None:
    command = str(args.get("command", "")).strip()
    if SHELL_OPERATORS.search(command):
        deny("Only plain `pf` commands are allowed, without shell operators.")
    try:
        words = shlex.split(command)
    except ValueError:
        deny("Could not read that command. Use `pf compile|check|preview ...`.")
    if len(words) < 2 or words[0] != "pf" or words[1] not in PF_SUBCOMMANDS:
        deny("The only command available is `pf compile <grid>`, `pf check <file>` or `pf preview [--force]`.")
    if any(word.startswith(("/", "~")) or ".." in word for word in words[2:]):
        deny("pf arguments must be paths inside this game folder.")


def main() -> None:
    event = json.load(sys.stdin)
    root = os.path.realpath(os.environ.get("CLAUDE_PROJECT_DIR") or event.get("cwd") or os.getcwd())
    tool = event.get("tool_name", "")
    args = event.get("tool_input") or {}
    if tool in FILE_TOOLS:
        check_file_tool(tool, args, root)
    elif tool == "Bash":
        check_bash(args)
    elif tool in AGENT_TOOLS:
        if args.get("subagent_type") not in ALLOWED_SUBAGENTS:
            deny("The only subagent here is `reviewer` (read-only). You are the one who writes.")
    elif tool not in ALWAYS_ALLOWED:
        deny(f"The tool {tool} is not part of this studio.")
    sys.exit(0)


if __name__ == "__main__":
    main()
