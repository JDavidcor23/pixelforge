"""The provider key never reaches a studio process: python3 -m unittest discover -s harness/tests"""
import os
import re
import subprocess
import unittest

HARNESS = os.path.join(os.path.dirname(__file__), "..")
SCRUB = os.path.join(HARNESS, "chat", "scrub-env.sh")
LAUNCH = os.path.join(HARNESS, "launch.sh")
# A fake key, built at run time so the secret scan does not take the test for a leak.
KEY = "-".join(["pxl", "SENTINEL", "0123456789abcdef"])
PLANTED = {
    "PIXELLAB_API_KEY": KEY, "pixellab_token": KEY, "RETRO_DIFFUSION_API_KEY": KEY, "ELEVENLABS_API_KEY": KEY,
    "SUPABASE_SERVICE_ROLE_KEY": KEY, "VERCEL_TOKEN": KEY, "PIXELFORGE_SPEND_CAP_USD": "9",
    "PIXELFORGE_PIXELLAB_KEY_FILE": "/somewhere/key",
}
KEPT = {"PIXELFORGE_MODEL": "sonnet", "ANTHROPIC_API_KEY": "mine", "HOME": "/home/x"}


def environment_after(mode: str) -> dict:
    result = subprocess.run(
        ["bash", "-c", f'source "{SCRUB}"; scrub_provider_env {mode}; env'],
        capture_output=True, text=True, timeout=30, env={"PATH": os.environ["PATH"], **PLANTED, **KEPT},
    )
    assert result.returncode == 0, result.stderr
    return dict(line.split("=", 1) for line in result.stdout.splitlines() if "=" in line)


class ScrubProviderEnvTest(unittest.TestCase):
    def test_the_terminal_studio_and_the_probes_get_none_of_the_provider_names(self):
        after = environment_after("all")
        self.assertEqual({name for name in PLANTED if name in after}, set())
        self.assertEqual({name: after.get(name) for name in KEPT}, KEPT)
        self.assertNotIn(KEY, "".join(after.values()))

    def test_the_bridge_keeps_only_where_the_key_file_is_and_the_cap(self):
        after = environment_after("keep-bridge")
        self.assertEqual({name for name in PLANTED if name in after}, {"PIXELFORGE_PIXELLAB_KEY_FILE", "PIXELFORGE_SPEND_CAP_USD"})
        self.assertNotIn(KEY, "".join(after.values()))
        self.assertEqual({name: after.get(name) for name in KEPT}, KEPT)

    def test_an_unknown_mode_removes_everything_rather_than_keeping_a_key(self):
        after = environment_after("whatever")
        self.assertEqual({name for name in PLANTED if name in after}, set())


class LaunchScriptTest(unittest.TestCase):
    def setUp(self):
        with open(LAUNCH, encoding="utf-8") as handle:
            self.script = handle.read()

    def test_every_way_to_start_claude_or_the_bridge_scrubs_first(self):
        self.assertIn('source "$SCRIPT_DIR/chat/scrub-env.sh"', self.script)
        bridge = self.script.index("exec node ")
        claude = self.script.index("exec claude ")
        self.assertIn("scrub_provider_env keep-bridge", self.script[:bridge])
        self.assertLess(self.script.rindex("scrub_provider_env keep-bridge", 0, bridge), bridge)
        # The probes and the terminal studio run `claude` directly: nothing of the provider is left by then.
        first_claude = re.search(r"^\s*(PIXELFORGE_PROBE=inventory )?claude -p", self.script, re.M).start()
        self.assertLess(self.script.index("scrub_provider_env all"), first_claude)
        self.assertLess(self.script.index("scrub_provider_env all"), claude)


if __name__ == "__main__":
    unittest.main()
