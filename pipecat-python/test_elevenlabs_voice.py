import os
import unittest
from unittest.mock import patch

from pipecat.pipeline.pipeline import Pipeline

from elevenlabs_voice import create_tts


class SpeechStageTests(unittest.TestCase):
    @patch.dict(os.environ, {"ELEVENLABS_API_KEY": "offline-test"}, clear=True)
    def test_default_stage(self):
        stage = create_tts()
        self.assertEqual(stage.settings.voice, "8fcyCHOzlKDlxh1InJSf")
        self.assertEqual(stage.settings.model, "eleven_flash_v2_5")
        self.assertIn(stage, Pipeline([stage]).processors)

    @patch.dict(os.environ, {"ELEVENLABS_API_KEY": "offline-test"}, clear=True)
    def test_custom_voice(self):
        os.environ["ELEVENLABS_VOICE_ID"] = " l7kNoIfnJKPg7779LI2t "
        self.assertEqual(create_tts().settings.voice, "l7kNoIfnJKPg7779LI2t")

    @patch.dict(os.environ, {}, clear=True)
    def test_missing_key(self):
        with self.assertRaisesRegex(ValueError, "ELEVENLABS_API_KEY"):
            create_tts()

    @patch.dict(os.environ, {"ELEVENLABS_API_KEY": "offline-test"}, clear=True)
    def test_blank_override(self):
        os.environ["ELEVENLABS_VOICE_ID"] = "  "
        with self.assertRaisesRegex(ValueError, "ELEVENLABS_VOICE_ID"):
            create_tts()
