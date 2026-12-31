"""
LiveKit Voice Agent starter with ElevenLabs Flash v2.5 (Dec 31, 2026 safe).

Voice IDs:
- Paid Voice Library, clear, for support (default, 2x credits, can vary by plan): egdQA558M1sKeWXK6DIf (Marcus)
- Paid Voice Library, fast and upbeat, for sales calls (2x credits, can vary by plan): apOzcbHULxCnvWfHPd41 (Tim Hook)
- Infinity alternative (paid API):     l7kNoIfnJKPg7779LI2t (Eddie, replaces retiring Eric)

Audition & compare more voices: https://aivoicedb.com/platforms/livekit-and-pipecat
"""

import os
from dotenv import load_dotenv
from livekit.agents import Agent, AgentSession, JobContext, WorkerOptions, cli
from livekit.plugins import deepgram, elevenlabs, openai, silero

load_dotenv()

DEFAULT_HQ_VOICE_ID = "egdQA558M1sKeWXK6DIf"  # Marcus
INFINITY_FALLBACK_ID = "l7kNoIfnJKPg7779LI2t"  # Eddie (Infinity)


def create_tts() -> elevenlabs.TTS:
    # The plugin only reads ELEVEN_API_KEY by itself, so pass our key explicitly.
    api_key = os.getenv("ELEVENLABS_API_KEY", "").strip()
    if not api_key:
        raise ValueError("Set ELEVENLABS_API_KEY before starting the agent.")
    return elevenlabs.TTS(
        api_key=api_key,
        voice_id=os.getenv("ELEVENLABS_VOICE_ID", "").strip() or DEFAULT_HQ_VOICE_ID,
        model="eleven_flash_v2_5",
        voice_settings=elevenlabs.VoiceSettings(
            stability=0.58,
            similarity_boost=0.78,
            style=0.15,
        ),
    )


class SupportVoiceAgent(Agent):
    def __init__(self) -> None:
        super().__init__(
            instructions=(
                "You are a warm, reliable customer support voice assistant. "
                "Keep spoken responses concise, clear, and conversational."
            )
        )


async def entrypoint(ctx: JobContext) -> None:
    await ctx.connect()

    session = AgentSession(
        vad=silero.VAD.load(),
        stt=deepgram.STT(model="nova-3"),
        llm=openai.LLM(model="gpt-4o-mini"),
        tts=create_tts(),
    )

    await session.start(agent=SupportVoiceAgent(), room=ctx.room)
    await session.generate_reply(
        instructions="Greet the caller briefly and ask how you can help today."
    )


if __name__ == "__main__":
    cli.run_app(WorkerOptions(entrypoint_fnc=entrypoint))
