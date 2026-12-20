#!/usr/bin/env python3
"""Checks an isolated studio run for leaks: reads the stream-json output of `claude -p`.

PASS needs: no MCP servers, default output style, only built-in plugins, every studio skill and
agent present (the creative pipeline's skills must exist in the template and be loaded), no
owner-specific skill/agent/command names, and the model reporting no auto memory.
"""
import json
import os
import sys

# The creative pipeline's skills: a template that lost one of them fails, instead of passing with fewer skills.
PIPELINE_SKILLS = ("pixel-art", "music", "sound-effects", "characters", "level-design", "pixelforge-build", "playtest")
FORBIDDEN = ("engram", "mem_", "memoria", "gentleman", "gentle", "jorge", "30x", "nemo", "hubspot", "orca", "mandame", "odd-")


def main(stream_path: str, template: str, gate_path: str = "") -> int:
    init, answer = None, ""
    with open(stream_path, encoding="utf-8") as stream:
        for line in stream:
            event = json.loads(line)
            if event.get("subtype") == "init":
                init = event
            if event.get("type") == "result":
                answer = str(event.get("result", ""))
    if init is None:
        print("FAIL: no init event (did claude start?)")
        return 1

    studio_skills = set(os.listdir(os.path.join(template, ".claude", "skills")))
    studio_agents = {name[:-3] for name in os.listdir(os.path.join(template, ".claude", "agents")) if name.endswith(".md")}
    problems = []
    lost = sorted(set(PIPELINE_SKILLS) - studio_skills)
    if lost:
        problems.append(f"template is missing pipeline skills: {lost}")
    if init.get("mcp_servers"):
        problems.append(f"MCP servers loaded: {init['mcp_servers']}")
    if init.get("output_style") != "default":
        problems.append(f"output style is {init.get('output_style')}")
    foreign = [plugin["name"] for plugin in init.get("plugins", []) if plugin.get("path") != "builtin"]
    if foreign:
        problems.append(f"non built-in plugins: {foreign}")
    missing = (studio_skills - set(init.get("skills", []))) | (studio_agents - set(init.get("agents", [])))
    if missing:
        problems.append(f"studio skills or agents missing: {sorted(missing)}")
    names = init.get("skills", []) + init.get("agents", []) + init.get("slash_commands", []) + init.get("tools", [])
    leaked = sorted({name for name in names for marker in FORBIDDEN if marker in name.lower()})
    if leaked:
        problems.append(f"owner-specific names: {leaked}")
    if "auto-memory: no" not in answer.lower():
        problems.append(f"model reports auto memory: {answer.strip()[:120]!r}")

    if gate_path:
        with open(gate_path, encoding="utf-8") as handle:
            gate = json.load(handle)
        if "blocked by hook" not in str(gate.get("result", "")) or gate.get("num_turns", 1) != 0:
            problems.append(f"entry gate did not block the disguised request: {str(gate.get('result', ''))[:120]!r}")

    if problems:
        print("FAIL")
        for problem in problems:
            print(f"- {problem}")
        return 1
    print(f"PASS: {len(init.get('skills', []))} skills ({len(studio_skills)} studio), "
          f"{len(init.get('agents', []))} agents, no MCP, default style, model {init.get('model')}"
          + ("; entry gate blocked the disguised request" if gate_path else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:4]))
