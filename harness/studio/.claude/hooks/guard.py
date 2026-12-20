#!/usr/bin/env python3
"""PreToolUse guard: the studio may touch only its own game folder and run only `pf`.

Enforced in code, not asked in a prompt:
- File tools resolve every path inside the run folder (CLAUDE_PROJECT_DIR).
- The harness itself (CLAUDE.md, .claude/, bin/, NOTICE, .studio/) is read-only to the builder. Every path segment
  is compared case-insensitively (the owner's disk is), and an existing protected file is also recognised by its
  device and inode, so a second name for it (a hard link) is protected too.
- Under assets/ the builder writes only the draft source files of a version folder that is not sealed:
  assets/<kind>/<id>/v<N>/{piece,source,song,sfx}.json, spelled exactly in lowercase. Baked files, the seal
  (proposal.json) and any sealed folder are written by `pf` and the bridge, never by the builder.
- Bash runs only `pf <subcommand> ...` with no shell operators. A `pf` flag never carries a path: only
  `--version <digits>` everywhere and `--force` for `preview` pass; any other `-` word or a word with `=` is denied.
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
PROTECTED = ("CLAUDE.md", ".claude", "bin", "NOTICE", ".memoria-ignore", ".gate-log.jsonl", ".gate-usage.json", ".studio")
# Launcher outputs: .probe.jsonl, .probe-gate.json and any later .probe* file.
PROTECTED_PREFIXES = (".probe",)
PROTECTED_FOLDED = tuple(name.casefold() for name in PROTECTED)
PROTECTED_PREFIXES_FOLDED = tuple(prefix.casefold() for prefix in PROTECTED_PREFIXES)
# Kept equal to PF_COMMAND_NAMES in scripts/pf/commands/index.ts (a test compares them).
PF_SUBCOMMANDS = {"compile", "check", "preview", "art", "propose", "status", "quote"}
# Kept equal to PIECE_KINDS in apps/editor/src/constants/studio-assets.ts (a test compares them). `level` is not a piece.
PIECE_KINDS = ("story", "character", "items", "theme", "music", "sfx")
ASSETS_DIR = "assets"
# Files the builder writes by hand. Everything else in a version folder (sheet.*, contact.png, proposal.json) is made by pf.
DRAFT_SOURCE_FILES = ("piece.json", "source.json", "song.json", "sfx.json", "draw_request.json")
SEAL_FILE = "proposal.json"
ASSET_FILE_PATTERN = re.compile(
    r"assets/(?P<kind>[a-z]+)/(?P<id>[a-z0-9-]+)/v(?P<version>[0-9]+)/(?P<name>[a-z_]+\.json)"
)
VERSION_FLAG = "--version"
FORCE_FLAG = "--force"
DIGITS = re.compile(r"[0-9]+")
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


def written_relative(root: str, candidate: str) -> str:
    """The path as the builder wrote it, relative to the real root, with `.` and `..` collapsed and no symlink followed.

    realpath() leaves letter case alone, so the case checks read this form. A path that names the run folder through
    a symlinked prefix (`/var` for `/private/var`) is rebuilt from the real prefix and the remaining segments as written.
    """
    full = os.path.normpath(os.path.join(root, os.path.expanduser(candidate)))
    relative = os.path.relpath(full, root)
    if not relative.startswith(".."):
        return relative
    head, rest = full, []
    while not os.path.lexists(head) and head != os.path.dirname(head):
        head, tail = os.path.split(head)
        rest.insert(0, tail)
    return os.path.relpath(os.path.join(os.path.realpath(head), *rest), root)


def is_protected_name(first: str) -> bool:
    folded = first.casefold()
    return folded in PROTECTED_FOLDED or folded.startswith(PROTECTED_PREFIXES_FOLDED)


def same_file_as_protected(root: str, relative: str) -> bool:
    """Second layer: the path (or a folder on its way) is the same device and inode as an existing protected entry."""
    identities = set()
    for name in PROTECTED:
        try:
            info = os.stat(os.path.join(root, name))
        except OSError:
            continue
        identities.add((info.st_dev, info.st_ino))
    if not identities:
        return False
    parts = relative.split(os.sep)
    for end in range(1, len(parts) + 1):
        try:
            info = os.stat(os.path.join(root, *parts[:end]))
        except OSError:
            break
        if (info.st_dev, info.st_ino) in identities:
            return True
    return False


def is_protected(root: str, candidate: str) -> bool:
    resolved = os.path.relpath(os.path.realpath(os.path.join(root, os.path.expanduser(candidate))), root)
    written = written_relative(root, candidate)
    return (is_protected_name(resolved.split(os.sep)[0]) or is_protected_name(written.split(os.sep)[0])
            or same_file_as_protected(root, written) or same_file_as_protected(root, resolved))


def check_assets_write(root: str, candidate: str) -> None:
    """Writes under assets/ must be the exact lowercase draft path of an unsealed version folder."""
    written = written_relative(root, candidate).replace(os.sep, "/")
    if written.split("/")[0].casefold() != ASSETS_DIR:
        return
    match = ASSET_FILE_PATTERN.fullmatch(written)
    if not match or match["kind"] not in PIECE_KINDS or match["name"] not in DRAFT_SOURCE_FILES:
        deny(f"{candidate}: the studio writes only assets/<kind>/<id>/v<N>/piece.json, source.json, song.json, sfx.json or draw_request.json, "
             "in lowercase. Baked files and the seal are made by `pf`.")
    folder = os.path.join(root, os.path.dirname(written))
    if os.path.lexists(os.path.join(folder, SEAL_FILE)):
        deny(f"{candidate} is in a version that was already proposed. Start a new version folder (v<N+1>) instead.")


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
            deny(f"{path} belongs to the studio harness and is read-only. Work in design/, levels/, assets/ drafts and game.json.")
        if tool in WRITE_TOOLS:
            check_assets_write(root, path)


def pf_arguments(subcommand: str, words: list) -> list:
    """The positional arguments of a `pf` call. Flags never carry paths: only `--version <digits>` and, for preview, `--force`."""
    positional, index = [], 0
    while index < len(words):
        word = words[index]
        if word == VERSION_FLAG and index + 1 < len(words) and DIGITS.fullmatch(words[index + 1]):
            index += 2
            continue
        if word == FORCE_FLAG and subcommand == "preview":
            index += 1
            continue
        if word.startswith("-"):
            deny(f"`pf {subcommand}` takes no option {word.split('=')[0]}. Only `--version <number>` and, for preview, `--force`.")
        if "=" in word:
            deny("pf arguments are plain paths and numbers: no `name=value` words.")
        positional.append(word)
        index += 1
    return positional


def check_bash(args: dict, root: str) -> None:
    command = str(args.get("command", "")).strip()
    if SHELL_OPERATORS.search(command):
        deny("Only plain `pf` commands are allowed, without shell operators.")
    try:
        words = shlex.split(command)
    except ValueError:
        deny("Could not read that command. Use `pf compile|check|preview|art|propose|status|quote ...`.")
    if len(words) < 2 or words[0] != "pf" or words[1] not in PF_SUBCOMMANDS:
        deny("The only command available is `pf compile|check|preview|art|propose|status|quote`.")
    positional = pf_arguments(words[1], words[2:])
    if any(escapes(word) for word in positional):
        deny("pf arguments must be paths inside this game folder.")
    if any(is_protected(root, word) for word in positional):
        deny("pf may not touch the studio harness files. Use design/, levels/, assets/ and game.json.")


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
