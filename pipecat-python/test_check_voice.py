import os
import subprocess
import sys
import unittest
from pathlib import Path

from check_voice import CATALOG, check


class CheckVoiceTests(unittest.TestCase):
    def test_retiring_and_replacement_are_distinct(self):
        self.assertEqual(len(CATALOG["retiring"]), 19)
        for old, row in CATALOG["retiring"].items():
            with self.subTest(name=row["name"]):
                status, message = check(old)
                self.assertEqual(status, 1)
                self.assertIn(row["id"], message)
                self.assertIn("paid plan", message)
                self.assertEqual(check(row["id"])[0], 0)

    def test_broken_callum_id_points_to_the_working_one(self):
        status, message = check("fs2OqxduwXgp9foh2xjK")
        self.assertEqual(status, 2)
        self.assertIn("5OSluWlAJntR1KG2pWaB", message)
        self.assertIn("voice_not_found", message)

    def test_river(self):
        status, message = check(" SAz9YHcvj6GT2YYXdXww ")
        self.assertEqual(status, 1)
        self.assertIn("Elowen (dvbL7qkNGZY1IqPGZAjM)", message)
        self.assertIn("2026-12-31", message)

    def test_legacy_never_auto_replaced(self):
        self.assertEqual(len(CATALOG["legacy"]), 8)
        for old in CATALOG["legacy"]:
            self.assertEqual(check(old)[0], 2)
        self.assertIn("Legacy Rachel", check("21m00Tcm4TlvDq8ikWAM")[1])

    def test_unlisted_defaults_need_a_manual_choice(self):
        for old, name in CATALOG["unlisted"].items():
            status, message = check(old)
            self.assertEqual(status, 2)
            self.assertIn(name, message)
            self.assertIn("no replacement", message)

    def test_starter_defaults(self):
        self.assertEqual(check(None)[0], 0)
        self.assertIn("Tim Hook", check(None)[1])
        self.assertEqual(check("apOzcbHULxCnvWfHPd41")[0], 0)
        self.assertEqual(check("egdQA558M1sKeWXK6DIf")[0], 0)
        self.assertEqual(check("XXxEgZQUteXm4aqJs5PQ")[0], 0)
        self.assertEqual(check("8fcyCHOzlKDlxh1InJSf")[0], 0)
        self.assertEqual(check("  ")[0], 2)

    def test_unknown_and_wrong_case_redacted(self):
        for raw in ("private-input", "saz9yhcvj6gt2yyxdxww"):
            status, message = check(raw)
            self.assertEqual(status, 2)
            self.assertNotIn(raw, message)

    def test_cli_without_site_packages_or_credentials(self):
        for value, code in (
            ("SAz9YHcvj6GT2YYXdXww", 1),
            ("dvbL7qkNGZY1IqPGZAjM", 0),
            ("private-input", 2),
        ):
            env = {
                k: v for k, v in os.environ.items() if not k.startswith("ELEVENLABS_")
            }
            env["ELEVENLABS_VOICE_ID"] = value
            run = subprocess.run(
                [
                    sys.executable,
                    "-IS",
                    str(Path(__file__).with_name("check_voice.py").resolve()),
                ],
                check=False,
                env=env,
                capture_output=True,
                text=True,
            )
            self.assertEqual(run.returncode, code, run.stderr)
            self.assertNotIn(value, run.stdout)
