/** Connects one Twilio Media Stream to one ElevenLabs agent conversation. */
import WebSocket from 'ws';
import { fetchJson } from './voices.mjs';

export const ELEVENLABS_API = 'https://api.elevenlabs.io';
const PHONE_AUDIO = 'ulaw_8000';
const MAX_BUFFERED_CHUNKS = 500; // about 10 seconds of caller audio

/** Reads a socket message. Anything that is not a JSON object becomes {}, so bad input cannot crash the server. */
export function parseEvent(raw) {
  try {
    const event = JSON.parse(raw);
    return event && typeof event === 'object' ? event : {};
  } catch {
    return {};
  }
}

/** The next voice cannot fix this, so stop trying. */
class SetupError extends Error {}

async function signedUrl({ apiBase, agentId, apiKey, retry }) {
  const url = new URL('/v1/convai/conversation/get-signed-url', apiBase);
  url.searchParams.set('agent_id', agentId);
  let signed;
  try {
    signed = (await fetchJson(url, { headers: { 'xi-api-key': apiKey }, timeoutMs: 4000, ...retry })).signed_url;
  } catch (error) {
    throw new SetupError(`Could not start an ElevenLabs conversation. ${error.message}`);
  }
  if (!signed) throw new SetupError('ElevenLabs returned no signed URL.');
  return signed;
}

/**
 * Resolves to 'completed' or 'failed' when the call is over.
 *
 * ElevenLabs can close the socket when a voice is unavailable or an override is not allowed.
 * If that happens before the caller has heard anything, the next voice is tried and the caller's
 * audio is kept. After the first audio, a new conversation would lose the context, so the call
 * ends as failed and the server plays the fallback message.
 */
export async function bridgeCall({ twilio, streamSid, voices, apiKey, agentId, apiBase = ELEVENLABS_API, retry, readyTimeoutMs = 5000, log = console }) {
  let agent = null;
  let ready = false;
  let heardAudio = false;
  let callerGone = twilio.readyState !== WebSocket.OPEN;
  let waiting = [];
  let onMark = null;

  const toTwilio = (message) => {
    if (twilio.readyState === WebSocket.OPEN) twilio.send(JSON.stringify({ ...message, streamSid }));
  };
  const toAgent = (message) => {
    if (agent?.readyState === WebSocket.OPEN) agent.send(JSON.stringify(message));
  };

  twilio.on('message', (raw) => {
    const event = parseEvent(raw);
    if (event.event === 'media' && event.media?.payload) {
      const chunk = { user_audio_chunk: event.media.payload };
      if (ready) toAgent(chunk);
      // Keep a copy until the agent speaks, in case the next voice has to take over.
      if (!heardAudio && waiting.push(chunk) > MAX_BUFFERED_CHUNKS) waiting.shift();
    } else if (event.event === 'mark' && event.mark?.name === 'goodbye') {
      onMark?.();
    } else if (event.event === 'stop') {
      callerGone = true;
      agent?.close();
    }
  });
  twilio.once('close', () => {
    callerGone = true;
    agent?.close();
    onMark?.();
  });

  const attempt = async (voiceId) => {
    const url = await signedUrl({ apiBase, agentId, apiKey, retry });
    if (callerGone) return 'completed';
    return new Promise((resolve, reject) => {
      let settled = false;
      const socket = new WebSocket(url, { maxPayload: 1024 * 1024, handshakeTimeout: readyTimeoutMs });
      agent = socket;
      ready = false;
      const settle = (action, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        ready = false;
        action(value);
        if (socket.readyState !== WebSocket.CLOSED) socket.terminate();
      };
      const timer = setTimeout(() => settle(reject, new Error('ElevenLabs did not start in time')), readyTimeoutMs);

      socket.on('open', () => {
        const start = { type: 'conversation_initiation_client_data' };
        if (voiceId) start.conversation_config_override = { tts: { voice_id: voiceId } };
        socket.send(JSON.stringify(start));
      });
      socket.on('message', (raw) => {
        if (settled) return;
        const event = parseEvent(raw);
        if (event.type === 'conversation_initiation_metadata') {
          const formats = event.conversation_initiation_metadata_event ?? {};
          if (formats.agent_output_audio_format !== PHONE_AUDIO || formats.user_input_audio_format !== PHONE_AUDIO) {
            settle(reject, new SetupError(`Set both the agent's input and output audio format to ${PHONE_AUDIO} in ElevenLabs.`));
            return;
          }
          clearTimeout(timer);
          ready = true;
          for (const chunk of waiting) toAgent(chunk);
        } else if (event.type === 'audio' && event.audio_event?.audio_base_64) {
          heardAudio = true;
          waiting = [];
          toTwilio({ event: 'media', media: { payload: event.audio_event.audio_base_64 } });
        } else if (event.type === 'interruption') {
          toTwilio({ event: 'clear' });
        } else if (event.type === 'ping') {
          toAgent({ type: 'pong', event_id: event.ping_event?.event_id });
        }
      });
      socket.on('error', (error) => settle(callerGone ? resolve : reject, callerGone ? 'completed' : new Error(`ElevenLabs connection error: ${error.code ?? error.message}`)));
      socket.on('close', (code) => {
        if (callerGone || (code === 1000 && heardAudio)) settle(resolve, 'completed');
        else settle(reject, new Error(`ElevenLabs closed the conversation (code ${code})`));
      });
    });
  };

  // Listeners above are already attached, so no caller audio is lost while the voice lookup finishes.
  for (const voiceId of await voices) {
    if (callerGone) return 'completed';
    const label = voiceId ?? "the agent's own voice";
    try {
      log.info(`Starting conversation with ${label}`);
      const result = await attempt(voiceId);
      if (!callerGone) {
        // Let Twilio finish playing the agent's last words before hanging up.
        await new Promise((resolve) => {
          const timer = setTimeout(resolve, 15000);
          onMark = () => {
            clearTimeout(timer);
            resolve();
          };
          toTwilio({ event: 'mark', mark: { name: 'goodbye' } });
        });
      }
      return result;
    } catch (error) {
      log.warn(`${label}: ${error.message}`);
      if (error instanceof SetupError || heardAudio) return 'failed';
    }
  }
  return 'failed';
}
