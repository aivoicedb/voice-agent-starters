"""
A voice agent you can talk to in the browser: Deepgram, OpenAI and ElevenLabs Flash v2.5.

Needs DEEPGRAM_API_KEY, OPENAI_API_KEY and ELEVENLABS_API_KEY.
Run `python bot.py`, then open http://localhost:7860.
"""

import os

from pipecat.audio.vad.silero import SileroVADAnalyzer
from pipecat.frames.frames import LLMRunFrame
from pipecat.pipeline.pipeline import Pipeline
from pipecat.pipeline.worker import PipelineWorker
from pipecat.processors.aggregators.llm_context import LLMContext
from pipecat.processors.aggregators.llm_response_universal import (
    LLMContextAggregatorPair,
    LLMUserAggregatorParams,
)
from pipecat.runner.types import RunnerArguments
from pipecat.runner.utils import create_transport
from pipecat.services.deepgram.stt import DeepgramSTTService
from pipecat.services.openai.llm import OpenAILLMService
from pipecat.transports.base_transport import BaseTransport, TransportParams
from pipecat.workers.runner import WorkerRunner

from elevenlabs_voice import create_tts

REQUIRED = ("DEEPGRAM_API_KEY", "OPENAI_API_KEY", "ELEVENLABS_API_KEY")
INSTRUCTIONS = (
    "You are a warm, reliable customer support voice assistant. "
    "Keep spoken responses concise, clear, and conversational."
)
TRANSPORTS = {
    "webrtc": lambda: TransportParams(audio_in_enabled=True, audio_out_enabled=True),
}


def missing_keys() -> list[str]:
    return [name for name in REQUIRED if not os.getenv(name, "").strip()]


def build_worker(transport: BaseTransport) -> PipelineWorker:
    context = LLMContext()
    turns = LLMContextAggregatorPair(
        context, user_params=LLMUserAggregatorParams(vad_analyzer=SileroVADAnalyzer())
    )
    llm = OpenAILLMService(
        api_key=os.environ["OPENAI_API_KEY"],
        settings=OpenAILLMService.Settings(
            model="gpt-4o-mini", system_instruction=INSTRUCTIONS
        ),
    )
    worker = PipelineWorker(
        Pipeline(
            [
                transport.input(),
                DeepgramSTTService(api_key=os.environ["DEEPGRAM_API_KEY"]),
                turns.user(),
                llm,
                create_tts(),
                transport.output(),
                turns.assistant(),
            ]
        )
    )

    @transport.event_handler("on_client_connected")
    async def greet(transport, client):
        context.add_message(
            {"role": "user", "content": "Greet me briefly and ask how you can help."}
        )
        await worker.queue_frames([LLMRunFrame()])

    return worker


async def bot(runner_args: RunnerArguments):
    transport = await create_transport(runner_args, TRANSPORTS)
    runner = WorkerRunner(handle_sigint=runner_args.handle_sigint)

    @transport.event_handler("on_client_disconnected")
    async def stop(transport, client):
        await runner.cancel()

    await runner.add_workers(build_worker(transport))
    await runner.run()


if __name__ == "__main__":
    from dotenv import load_dotenv
    from pipecat.runner.run import main

    load_dotenv()
    if missing := missing_keys():
        raise SystemExit(f"Set {', '.join(missing)} before starting the bot.")
    main()
