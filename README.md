# Voice Agent Starters — Vapi AI, Retell AI & LiveKit (ElevenLabs Flash v2.5, Dec 31 Safe)

Production starter templates for real-time phone and web voice agents using **ElevenLabs `eleven_flash_v2_5`** (~75ms TTFB), pre-audited against the **December 31, 2026** ElevenLabs Default Voice retirement.

Every starter is pre-configured with low-latency telephony settings and documents both:
- **Curated Voice Library HQ picks** (`Joseph` `8fcyCHOzlKDlxh1InJSf` for calm customer support & receptionists; `Marcus` `egdQA558M1sKeWXK6DIf` for upbeat booking & SaaS demos), and
- **Official free-tier Infinity (∞) fallback IDs** (`Eddie` `l7kNoIfnJKPg7779LI2t` replacing Eric; `Caleb` `AaOhDHYJ1XLZk74lXhdE` replacing Chris).

## Starters Included

| Directory | Stack | Primary Voice Pick | Free-Tier Infinity Fallback | Playbook |
| :--- | :--- | :--- | :--- | :--- |
| [`vapi/`](vapi/) | Vapi AI JSON + Node 20+ launcher | **Joseph** (`8fcyCHOzlKDlxh1InJSf`) | **Eddie** (`l7kNoIfnJKPg7779LI2t`) | https://aivoicedb.com/platforms/vapi |
| [`retell/`](retell/) | Retell AI JSON + Node 20+ launcher | **Marcus** (`egdQA558M1sKeWXK6DIf`) | **Caleb** (`AaOhDHYJ1XLZk74lXhdE`) | https://aivoicedb.com/platforms/retell-ai |
| [`livekit-python/`](livekit-python/) | LiveKit Agents (Python) + Flash v2.5 | **Joseph** (`8fcyCHOzlKDlxh1InJSf`) | **Eddie** (`l7kNoIfnJKPg7779LI2t`) | https://aivoicedb.com/platforms/livekit-and-pipecat |

## Quick Start

1. Copy `.env.example` to `.env` and fill in your API keys.
2. **Vapi AI:**
   ```bash
   node vapi/create-assistant.mjs
   ```
3. **Retell AI:**
   ```bash
   node retell/create-agent.mjs
   ```
4. **LiveKit Agents (Python):**
   ```bash
   cd livekit-python
   pip install -r requirements.txt
   python agent.py dev
   ```

> **Free-tier ElevenLabs API key?** Set `ELEVENLABS_VOICE_ID=l7kNoIfnJKPg7779LI2t` (Eddie ∞) or `AaOhDHYJ1XLZk74lXhdE` (Caleb ∞) in `.env` so every starter uses official ElevenLabs Infinity voices without requiring a paid Voice Library plan.

## Dec 31, 2026 Audit Tools & Auditions

- **Audition voices inline & compare WPM:** https://aivoicedb.com/voices
- **Customer Service AI Voice Casting Guide:** https://aivoicedb.com/guides/customer-service-ai-voice
- **Scan your repo for retiring Default Voice IDs:** `npx aivoicedb-audit .` or https://aivoicedb.com/scanner
- **Zero-key MCP Server:** `https://aivoicedb.com/mcp`

## License

MIT — see [LICENSE](LICENSE).
