import os

from pipecat.services.elevenlabs.tts import ElevenLabsTTSService

DEFAULT_VOICE_ID = "8fcyCHOzlKDlxh1InJSf"  # Joseph


def create_tts() -> ElevenLabsTTSService:
    api_key = os.getenv("ELEVENLABS_API_KEY", "").strip()
    if not api_key:
        raise ValueError("Set ELEVENLABS_API_KEY before creating the speech service.")

    voice_id = os.getenv("ELEVENLABS_VOICE_ID", DEFAULT_VOICE_ID).strip()
    if not voice_id:
        raise ValueError("Set ELEVENLABS_VOICE_ID or unset it to use Joseph.")

    return ElevenLabsTTSService(
        api_key=api_key,
        settings=ElevenLabsTTSService.Settings(
            voice=voice_id,
            model="eleven_flash_v2_5",
        ),
    )
