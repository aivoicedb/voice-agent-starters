# AIVoiceDB voice agents for Twilio, Vapi, Retell, LiveKit and Pipecat

[![CI](https://github.com/aivoicedb/voice-agent-starters/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/aivoicedb/voice-agent-starters/actions/workflows/ci.yml)

> We create and promote some listed voices and may earn rewards from their use.

Voice Library API calls require a paid ElevenLabs plan, including for Infinity voices. Public voice IDs identify voices. API calls use your credentials and may incur charges.

Use these starters for customer support and appointment booking with `eleven_flash_v2_5`. For Vapi, LiveKit, Pipecat and Twilio, set `ELEVENLABS_VOICE_ID` to a voice available to your account, such as `l7kNoIfnJKPg7779LI2t` for Eddie. A public ID does not guarantee access.

## Example migration report

Offline scan of the sample below with [Action v1.1.0](https://github.com/aivoicedb/dec31-audit-action/releases/tag/v1.1.0). Both Default IDs retire December 31, 2026. These are example findings, separate from the current starters.

| Sample file and line | Retiring voice | Official Infinity replacement |
| --- | --- | --- |
| `vapi-support.json:2` | Sarah · `EXAVITQu4vr4xnSDxMaL` | [Audition Talia](https://aivoicedb.com/replace/sarah?src=readme-report) · `OZ0L6eISlOejga3XjDFt` |
| `vapi-story.json:2` | Brian · `nPczCjzI2devNBz1zQrb` | [Audition Sawyer](https://aivoicedb.com/replace/brian?src=readme-report) · `8dEUmyPMdDdK91vboYih` |

### Check your export before deployment

Save the `vapi-support.json` sample below or use your own export. Run with Node.js 18 or newer.

```sh
npx aivoicedb-audit vapi-support.json --report html --output ../voice-review.html
```

Open `../voice-review.html` to see matching lines, preview replacement voices and review deployment examples. Exit code `1` means the scan found a match. Use a fresh output filename each time. npm may download the package. Scanning stays local and needs no API key. Retell requires a workspace `voice_id`. Never apply `--fix` to a Retell export.

[Scan your own exports locally](https://aivoicedb.com/tools/agency-audit?src=readme-report) · [Connect a coding assistant](https://aivoicedb.com/mcp#install)

<details>
<summary>Copy the sample and guarded Vapi patch</summary>

Save each example as a local JSON file for scanning only. No credentials are needed. Do not run these fixtures against a provider.

`vapi-support.json`

```json
{
  "voice":{"provider":"11labs","voiceId":"EXAVITQu4vr4xnSDxMaL"}
}
```

`vapi-story.json`

```json
{
  "voice":{"provider":"11labs","voiceId":"nPczCjzI2devNBz1zQrb"}
}
```

Apply this RFC 6902 JSON Patch to a copy of `vapi-support.json`. It changes only Sarah’s voice ID. Review Brian separately. Stop if a test fails.

```json
[
  {"op":"test","path":"/voice/provider","value":"11labs"},
  {"op":"test","path":"/voice/voiceId","value":"EXAVITQu4vr4xnSDxMaL"},
  {"op":"replace","path":"/voice/voiceId","value":"OZ0L6eISlOejga3XjDFt"}
]
```

Confirm access before deploying. Voice Library API use requires a paid ElevenLabs plan. Retell needs the ID from List Voices in the target workspace.

</details>

## Starters Included

| Directory | Stack | Primary Voice Pick | Infinity alternative | Playbook |
| :--- | :--- | :--- | :--- | :--- |
| [`vapi/`](vapi/) | Vapi AI JSON + Node 20+ launcher | **Tim Hook** (`apOzcbHULxCnvWfHPd41`) | **Eddie** (`l7kNoIfnJKPg7779LI2t`) | https://aivoicedb.com/platforms/vapi |
| [`retell/`](retell/) | Retell AI JSON + Node 20+ launcher | **Tim Hook** (`apOzcbHULxCnvWfHPd41`) | **Caleb** (`AaOhDHYJ1XLZk74lXhdE`) | https://aivoicedb.com/platforms/retell-ai |
| [`twilio-elevenlabs/`](twilio-elevenlabs/) | Twilio Media Streams + ElevenLabs Agents (Node 20+) | Chosen by [`/api/route`](https://aivoicedb.com/api/route?use_case=support), currently **Tim Hook** (`apOzcbHULxCnvWfHPd41`) | **Eddie** (`l7kNoIfnJKPg7779LI2t`) | [Setup](#twilio-and-elevenlabs-agents) |
| [`livekit-python/`](livekit-python/) | LiveKit Agents (Python) + Flash v2.5 | **Tim Hook** (`apOzcbHULxCnvWfHPd41`) | **Eddie** (`l7kNoIfnJKPg7779LI2t`) | https://aivoicedb.com/platforms/livekit-and-pipecat |
| [`pipecat-python/`](pipecat-python/) | Pipecat 1.18.0 (Python 3.11+) + Flash v2.5 | **Tim Hook** (`apOzcbHULxCnvWfHPd41`) | **Eddie** (`l7kNoIfnJKPg7779LI2t`) | https://aivoicedb.com/platforms/livekit-and-pipecat |

Tim Hook is upbeat and suits support, receptionists, sales calls and onboarding. He speaks fast, so check that callers catch every digit. For a clear, more measured line, an IVR menu or upset callers, use **Marcus** (`egdQA558M1sKeWXK6DIf`). **Colby** (`XXxEgZQUteXm4aqJs5PQ`) is a slower, warmer third option with a Southern accent. All three use 2x credits on ElevenLabs, though this can vary by plan. We create and promote these voices, and we earn more when you use them. For a voice that uses 1x credits, or one that Twilio Conversation Relay carries, use **Joseph** (`8fcyCHOzlKDlxh1InJSf`).

## Run with Docker

Copy `.env.example` to `.env`, fill in the values for the starter you want, then start it.

```bash
cp .env.example .env
docker compose up livekit
```

| Command | What you get | Settings you need |
| :--- | :--- | :--- |
| `docker compose up livekit` | A worker that joins rooms in your LiveKit project | `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `ELEVENLABS_API_KEY`, `OPENAI_API_KEY`, `DEEPGRAM_API_KEY` |
| `docker compose up pipecat` | An agent you talk to at http://localhost:7860 | `ELEVENLABS_API_KEY`, `OPENAI_API_KEY`, `DEEPGRAM_API_KEY` |
| `docker compose up twilio` | A phone agent server on port 8080 | [Twilio setup](#twilio-and-elevenlabs-agents) |

Pipecat uses the host network for browser audio. In Docker Desktop, first turn on **Settings → Resources → Network → Enable host networking**. It listens on localhost only, because anyone who can open that page can use your API keys.

### Deploy the LiveKit worker to Render

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/aivoicedb/voice-agent-starters)

Render asks for your keys before it deploys. It runs as a background worker, which has no free plan on Render. The button covers LiveKit only. The Pipecat page needs direct UDP connections, which Render does not accept. For Railway, create a service from this repository and set its root directory to `livekit-python` or `twilio-elevenlabs`. Railway then builds the Dockerfile there.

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

### Twilio and ElevenLabs Agents

This server answers a Twilio phone number with your ElevenLabs agent. It uses your own accounts, and calls cost money on both.

1. In ElevenLabs, open your agent. Set the voice output format and the user input format to **μ-law 8000 Hz**.
2. In the agent's **Security** settings, allow the **Voice** override. Without it, the agent answers in the voice saved on the agent.
3. Set `PUBLIC_BASE_URL`, `TWILIO_AUTH_TOKEN`, `ELEVENLABS_API_KEY` and `ELEVENLABS_AGENT_ID` in `.env`. `PUBLIC_BASE_URL` is the https address of a tunnel or host that reaches port 8080.
4. Run `docker compose up twilio`, or without Docker (Node.js 20.6+):

```bash
cd twilio-elevenlabs
npm ci
node --env-file=../.env index.mjs
```

5. In Twilio, set your number's voice webhook to `https://your-address/voice` with **HTTP POST**.

What it handles:

- **Signatures.** Webhooks and the audio socket are refused unless Twilio signed them with your auth token. The audio socket also needs a one-time token issued for that call.
- **Voice choice.** `ELEVENLABS_VOICE_ID` is tried first if you set it. Next come two voices from `https://aivoicedb.com/api/route` for your `VOICE_USE_CASE` and `VOICE_TIER`, or a short built-in list if that lookup fails. Last is the voice saved on your agent. The lookup sends only the use case, tier and platform. It ranks voices that we create and promote, and we earn more when you use them.
- **Retries.** Timeouts, rate limits and server errors are retried with a short wait. A bad key is not retried.
- **Fallback.** If ElevenLabs refuses a voice before the caller hears anything, the next voice is tried and the caller's words are kept. If the agent cannot answer, or drops mid-call, the caller hears an apology or is forwarded to `FALLBACK_PHONE_NUMBER`.

Run one instance. Call state is held in memory.

### LiveKit

```bash
cd livekit-python
uv run --with-requirements requirements.txt agent.py dev
```

### Pipecat

In [Pipecat examples #278](https://github.com/pipecat-ai/pipecat-examples/pull/278), an unset or blank `ELEVENLABS_VOICE_ID` keeps each Modal bot's default, including River for OpenAI. This starter uses Tim Hook when unset and rejects empty or whitespace-only values.

Set `ELEVENLABS_VOICE_ID` in your shell and run `python check_voice.py` from [pipecat-python/](pipecat-python/). This offline check needs no API key or extra packages and makes no changes. Review unknown IDs manually or scan local exports with the [agency bulk auditor](https://aivoicedb.com/tools/agency-audit).

River (`SAz9YHcvj6GT2YYXdXww`) retires December 31, 2026. To switch to Elowen, confirm your account has access, then set `ELEVENLABS_VOICE_ID=dvbL7qkNGZY1IqPGZAjM` in the server environment. Voice Library API use requires a paid ElevenLabs plan.

Run the configuration tests with Python 3.11+ and uv. The tests use a simulated key and generate no speech. The first run may download dependencies.

```bash
cd pipecat-python
uv run --with-requirements requirements.txt python -m unittest -v
```

To talk to a complete agent in your browser, set `ELEVENLABS_API_KEY`, `OPENAI_API_KEY` and `DEEPGRAM_API_KEY`, run [bot.py](pipecat-python/bot.py) and open http://localhost:7860.

```bash
cd pipecat-python
uv run --with-requirements requirements.txt bot.py
```

To add speech to your own app instead, add [elevenlabs_voice.py](pipecat-python/elevenlabs_voice.py) to your Pipecat 1.18.0 app and install the [starter requirements](pipecat-python/requirements.txt). Set `ELEVENLABS_API_KEY` on the server. The factory uses Tim Hook by default. To use Eddie, set `ELEVENLABS_VOICE_ID=l7kNoIfnJKPg7779LI2t`.

Place the speech service after your text generator and before audio output. This example assumes your app already defines `transport`, `stt` and `llm`.

```python
from pipecat.pipeline.pipeline import Pipeline
from elevenlabs_voice import create_tts

pipeline = Pipeline([transport.input(), stt, llm, create_tts(), transport.output()])
```

## Tests

All tests run offline without credentials. [CI](.github/workflows/ci.yml) runs them for every starter, then builds and starts each Docker image.

```bash
(cd twilio-elevenlabs && npm ci && npm test)
node --test tests/launchers.test.mjs
(cd livekit-python && uv run --with-requirements requirements.txt python -m unittest)
(cd pipecat-python && uv run --with-requirements requirements.txt python -m unittest)
```

## Plan a Vapi voice integration

Use the [agency bulk auditor](https://aivoicedb.com/tools/agency-audit) to find retiring voice IDs in local agent exports. For Vapi, send a read-only `POST` to `https://aivoicedb.com/api/voice-plan` with `Content-Type: application/json`.

```json
{"platform":"vapi","use_case":"customer support"}
```

For a migration, replace `use_case` with `source_id` and the public retiring voice ID from the audit. You can pass the same inputs to `plan_voice_integration` via [AIVoiceDB MCP](https://aivoicedb.com/mcp). Send only public IDs and generic use cases. Keep agent exports local.

If a candidate is returned, review `candidates[0].config` for the proposed settings. When the planner matches a retiring ID and returns `candidates[0].patch`, review the RFC 6902 operations against a local copy of the export before applying them. The planner leaves the agent unchanged. The patch targets the local JSON document. Use the provider's documented body for API requests.

For Retell, look up the replacement `voice_id` in the target workspace and enter it manually.

## Audit voice IDs in GitHub Actions

In a GitHub fork with Actions enabled, open **Actions → Audit ElevenLabs voice IDs → Run workflow**. It also runs on pushes to `main` and on pull requests. Cloning locally does not start CI.

The workflow pins [AIVoiceDB v1.1.0](https://github.com/aivoicedb/dec31-audit-action/releases/tag/v1.1.0) and checks the LiveKit, Pipecat, Twilio, Vapi and Retell starter files plus `.env.example` and `render.yaml`. It skips the Pipecat reference map and test fixtures. The scan runs offline without an ElevenLabs key.

Open the run summary for counts and audition links. A match fails the check. Download **voice-migration** under **Artifacts** within one day for Markdown, HTML and JSON with relative paths and line numbers. Review dynamic IDs separately. For Retell, set `RETELL_VOICE_ID` to the `voice_id` returned by List Voices in the target workspace.

## Tools

- [Compare speaking rates and open official preview links](https://aivoicedb.com/voices)
- [AI Receptionist & Voice Agent Casting Guide](https://aivoicedb.com/use-cases/ai-receptionist-voice-agents)
- [Replace retired voice IDs](https://aivoicedb.com/migrate)
- [Inline Agent Decision Table (/llms.txt)](https://aivoicedb.com/llms.txt)
- Run `npx aivoicedb-audit .` locally or [scan redacted text in your browser](https://aivoicedb.com/scanner).
- The remote MCP server at `https://aivoicedb.com/mcp` receives tool inputs. Send only public IDs or redacted examples.

## License

[MIT](LICENSE) applies to the starters.

ElevenLabs is a trademark of ElevenLabs, Inc. This independent project is neither sponsored nor endorsed by ElevenLabs.
