# AIVoiceDB voice agents for Vapi, Retell, LiveKit and Pipecat

> AIVoiceDB is an independent ElevenLabs affiliate. We may earn a commission on referrals and receive rewards when you use our voices.

Voice Library API calls require a paid ElevenLabs plan, including for Infinity voices. Public voice IDs identify voices. API calls use your credentials and may incur charges.

Use these starters for customer support and appointment booking with `eleven_flash_v2_5`. For Vapi, LiveKit and Pipecat only, set `ELEVENLABS_VOICE_ID` to a voice available to your account, such as `l7kNoIfnJKPg7779LI2t` for Eddie. A public ID does not guarantee access.

## Starters Included

| Directory | Stack | Primary Voice Pick | Infinity alternative | Playbook |
| :--- | :--- | :--- | :--- | :--- |
| [`vapi/`](vapi/) | Vapi AI JSON + Node 20+ launcher | **Joseph** (`8fcyCHOzlKDlxh1InJSf`) | **Eddie** (`l7kNoIfnJKPg7779LI2t`) | https://aivoicedb.com/platforms/vapi |
| [`retell/`](retell/) | Retell AI JSON + Node 20+ launcher | **Marcus** (`egdQA558M1sKeWXK6DIf`) | **Caleb** (`AaOhDHYJ1XLZk74lXhdE`) | https://aivoicedb.com/platforms/retell-ai |
| [`livekit-python/`](livekit-python/) | LiveKit Agents (Python) + Flash v2.5 | **Joseph** (`8fcyCHOzlKDlxh1InJSf`) | **Eddie** (`l7kNoIfnJKPg7779LI2t`) | https://aivoicedb.com/platforms/livekit-and-pipecat |
| [`pipecat-python/`](pipecat-python/) | Pipecat 1.18.0 (Python 3.11+) + Flash v2.5 | **Joseph** (`8fcyCHOzlKDlxh1InJSf`) | **Eddie** (`l7kNoIfnJKPg7779LI2t`) | https://aivoicedb.com/platforms/livekit-and-pipecat |

## Quick start

Set the required environment variables in your shell or a secret manager. See [.env.example](.env.example) for variable names. Never commit credentials. Review the configuration before running a launcher, as it can create resources in your account.

### Vapi

Set `VAPI_API_KEY`.

```bash
node vapi/create-assistant.mjs
```

### Retell

Set `RETELL_API_KEY` and `RETELL_LLM_ID`. [Import the ElevenLabs voice](https://docs.retellai.com/build/voice) into your Retell workspace. Run [List Voices](https://docs.retellai.com/api-references/list-voices) in that workspace and copy the returned `voice_id` exactly into `RETELL_VOICE_ID`.

```bash
node retell/create-agent.mjs
```

### LiveKit

```bash
cd livekit-python
uv run --with-requirements requirements.txt agent.py dev
```

### Pipecat

Run the configuration tests with Python 3.11+ and uv. The tests use a simulated key and generate no speech. The first run may download dependencies.

```bash
cd pipecat-python
uv run --with-requirements requirements.txt python -m unittest -v
```

For live speech, add [elevenlabs_voice.py](pipecat-python/elevenlabs_voice.py) to your Pipecat 1.18.0 app and install the [starter requirements](pipecat-python/requirements.txt). Set `ELEVENLABS_API_KEY` on the server. The factory uses Joseph by default. To use Eddie, set `ELEVENLABS_VOICE_ID=l7kNoIfnJKPg7779LI2t`.

Place the speech service after your text generator and before audio output. This example assumes your app already defines `transport`, `stt` and `llm`.

```python
from pipecat.pipeline.pipeline import Pipeline
from elevenlabs_voice import create_tts

pipeline = Pipeline([transport.input(), stt, llm, create_tts(), transport.output()])
```

## Tools

- [Compare speaking rates and open official preview links](https://aivoicedb.com/voices)
- Run `npx aivoicedb-audit .` locally or [scan redacted text in your browser](https://aivoicedb.com/scanner).
- The remote MCP server at `https://aivoicedb.com/mcp` receives tool inputs. Send only public IDs or redacted examples.

## License

[MIT](LICENSE) applies to the starters.

ElevenLabs and the ElevenLabs logo are registered trademarks or trademarks of ElevenLabs, Inc. Used with permission. AIVoiceDB is not sponsored by, endorsed by, or affiliated with ElevenLabs except as an independent participant in the ElevenLabs Creator Affiliate Program.
