"""Offline tests. No credentials, no speech and no calls to any provider."""

import os
import subprocess
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

from pipecat.processors.frame_processor import FrameProcessor
from pipecat.services.elevenlabs.tts import ElevenLabsTTSService

import bot

KEYS = dict.fromkeys(bot.REQUIRED, "offline-test")


class FakeTransport:
    def __init__(self):
        self.handlers = {}
        self._in, self._out = FrameProcessor(), FrameProcessor()

    def input(self):
        return self._in

    def output(self):
        return self._out

    def event_handler(self, name):
        return lambda handler: self.handlers.setdefault(name, handler)


class BotTests(unittest.IsolatedAsyncioTestCase):
    @patch.dict(os.environ, KEYS, clear=True)
    async def test_worker_builds_with_speech_before_output(self):
        transport = FakeTransport()
        order = []
        real = bot.Pipeline
        with patch.object(
            bot, "Pipeline", lambda stages: order.extend(stages) or real(stages)
        ):
            bot.build_worker(transport)
        speech = next(s for s in order if isinstance(s, ElevenLabsTTSService))
        self.assertEqual(speech.settings.voice, "apOzcbHULxCnvWfHPd41")
        self.assertEqual(order.index(transport.output()), order.index(speech) + 1)
        self.assertIn("on_client_connected", transport.handlers)

    def test_missing_keys(self):
        with patch.dict(os.environ, {**KEYS, "OPENAI_API_KEY": " "}, clear=True):
            self.assertEqual(bot.missing_keys(), ["OPENAI_API_KEY"])
        with patch.dict(os.environ, KEYS, clear=True):
            self.assertEqual(bot.missing_keys(), [])

    def test_script_stops_without_keys(self):
        env = {k: v for k, v in os.environ.items() if k not in bot.REQUIRED}
        env.update(dict.fromkeys(bot.REQUIRED, ""))
        run = subprocess.run(
            [sys.executable, str(Path(__file__).with_name("bot.py"))],
            check=False,
            env=env,
            capture_output=True,
            text=True,
        )
        self.assertNotEqual(run.returncode, 0)
        self.assertIn("Set DEEPGRAM_API_KEY, OPENAI_API_KEY", run.stderr)


if __name__ == "__main__":
    unittest.main()
