"""
LiveKit Voice Agent starter with ElevenLabs Flash v2.5 (Dec 31, 2026 safe).

Voice IDs:
- Paid Voice Library, upbeat (default, 2x credits, can vary by plan): apOzcbHULxCnvWfHPd41 (Tim Hook)
- Paid Voice Library, clear and more measured (2x credits, can vary by plan): egdQA558M1sKeWXK6DIf (Marcus)
- Infinity alternative (paid API):     l7kNoIfnJKPg7779LI2t (Eddie, replaces retiring Eric)

Audition & compare more voices: https://aivoicedb.com/platforms/livekit-and-pipecat
"""

import os
from dotenv import load_dotenv
from livekit.agents import Agent, AgentSession, JobContext, WorkerOptions, cli
from livekit.plugins import deepgram, elevenlabs, openai, silero

load_dotenv()

DEFAULT_HQ_VOICE_ID = "apOzcbHULxCnvWfHPd41"  # Tim Hook
INFINITY_FALLBACK_ID = "l7kNoIfnJKPg7779LI2t"  # Eddie (Infinity)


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

    voice_id = os.getenv("ELEVENLABS_VOICE_ID", DEFAULT_HQ_VOICE_ID)

    session = AgentSession(
        vad=silero.VAD.load(),
        stt=deepgram.STT(model="nova-3"),
        llm=openai.LLM(model="gpt-4o-mini"),
        tts=elevenlabs.TTS(
            voice_id=voice_id,
            model="eleven_flash_v2_5",
            voice_settings=elevenlabs.VoiceSettings(
                stability=0.58,
                similarity_boost=0.78,
                style=0.15,
            ),
        ),
    )

    await session.start(agent=SupportVoiceAgent(), room=ctx.room)
    await session.generate_reply(
        instructions="Greet the caller briefly and ask how you can help today."
    )


if __name__ == "__main__":
    cli.run_app(WorkerOptions(entrypoint_fnc=entrypoint))
