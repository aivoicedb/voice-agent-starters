"""Offline tests. No LiveKit server, no credentials and no speech."""

import os
import unittest
from unittest.mock import patch

import agent

KEY = {"ELEVENLABS_API_KEY": "offline-test"}


class SpeechTests(unittest.TestCase):
    @patch.dict(os.environ, KEY, clear=True)
    def test_documented_key_and_default_voice(self):
        tts = agent.create_tts()
        self.assertEqual(tts._opts.api_key, "offline-test")
        self.assertEqual(tts._opts.voice_id, "egdQA558M1sKeWXK6DIf")
        self.assertEqual(tts.model, "eleven_flash_v2_5")

    def test_voice_override_and_blank_override(self):
        for value, expected in (
            (" l7kNoIfnJKPg7779LI2t ", "l7kNoIfnJKPg7779LI2t"),
            ("  ", "egdQA558M1sKeWXK6DIf"),
        ):
            env = {**KEY, "ELEVENLABS_VOICE_ID": value}
            with self.subTest(value=value), patch.dict(os.environ, env, clear=True):
                self.assertEqual(agent.create_tts()._opts.voice_id, expected)

    @patch.dict(os.environ, {"ELEVENLABS_API_KEY": " "}, clear=True)
    def test_missing_key(self):
        with self.assertRaisesRegex(ValueError, "ELEVENLABS_API_KEY"):
            agent.create_tts()

    def test_agent_has_instructions(self):
        self.assertIn("customer support", agent.SupportVoiceAgent().instructions)


if __name__ == "__main__":
    unittest.main()
