/** HTTP webhooks and the Media Streams socket. Every Twilio request must carry a valid signature. */
import { randomBytes, timingSafeEqual } from 'node:crypto';
import http from 'node:http';
import twilio from 'twilio';
import { WebSocketServer } from 'ws';
import { bridgeCall, parseEvent } from './bridge.mjs';
import { voicesForCall } from './voices.mjs';

const MAX_BODY_BYTES = 64 * 1024;
const CALL_START_MS = 60_000;
const OUTCOME_MS = 10 * 60_000;

export function readConfig(env = process.env) {
  const value = (name) => env[name]?.trim() ?? '';
  const missing = ['PUBLIC_BASE_URL', 'TWILIO_AUTH_TOKEN', 'ELEVENLABS_API_KEY', 'ELEVENLABS_AGENT_ID'].filter((name) => !value(name));
  if (missing.length) throw new Error(`Set ${missing.join(', ')}. See .env.example.`);
  let base;
  try {
    base = new URL(value('PUBLIC_BASE_URL'));
  } catch {
    throw new Error('PUBLIC_BASE_URL must be a full URL, such as https://example.com');
  }
  if (base.protocol !== 'https:' || base.pathname !== '/' || base.search) {
    throw new Error('PUBLIC_BASE_URL must start with https:// and have no path');
  }
  const forwardTo = value('FALLBACK_PHONE_NUMBER');
  if (forwardTo && !/^\+[1-9]\d{6,14}$/.test(forwardTo)) {
    throw new Error('FALLBACK_PHONE_NUMBER must look like +15551234567');
  }
  const tier = value('VOICE_TIER') || 'any';
  if (!['any', '1x', '2x'].includes(tier)) throw new Error('VOICE_TIER must be any, 1x or 2x');
  return {
    publicOrigin: base.origin,
    authToken: value('TWILIO_AUTH_TOKEN'),
    apiKey: value('ELEVENLABS_API_KEY'),
    agentId: value('ELEVENLABS_AGENT_ID'),
    pinnedVoiceId: value('ELEVENLABS_VOICE_ID'),
    useCase: value('VOICE_USE_CASE') || 'support',
    tier,
    forwardTo,
  };
}

function sameToken(expected, received) {
  const a = Buffer.from(expected);
  const b = Buffer.from(typeof received === 'string' ? received : '');
  return a.length === b.length && timingSafeEqual(a, b);
}

async function readForm(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) return null;
    chunks.push(chunk);
  }
  const form = Object.create(null); // so a field named __proto__ is signed like any other
  // Twilio signs repeated fields as a list, so keep them all.
  for (const [key, value] of new URLSearchParams(Buffer.concat(chunks).toString('utf8'))) {
    if (!(key in form)) form[key] = value;
    else form[key] = [].concat(form[key], value);
  }
  return form;
}

/** `overrides` lets the tests point at local stand-ins. Production uses the defaults. */
export function createServer(config, overrides = {}) {
  const log = overrides.log ?? console;
  const calls = new Map(); // CallSid -> { token, voices }
  const outcomes = new Map(); // CallSid -> 'completed' | 'failed'
  const socketOrigin = config.publicOrigin.replace(/^https/, 'wss');

  const remember = (map, key, value, ms) => {
    map.set(key, value);
    setTimeout(() => {
      if (map.get(key) === value) map.delete(key);
    }, ms).unref();
  };
  // The signed URL comes from PUBLIC_BASE_URL, never from Host or X-Forwarded headers, which a caller can set.
  const signed = (req, url, params) => twilio.validateRequest(config.authToken, req.headers['x-twilio-signature'] ?? '', url, params);

  const server = http.createServer(async (req, res) => {
    const send = (status, body, type = 'text/plain') => {
      res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', ...(status === 413 && { Connection: 'close' }) });
      res.end(body);
    };
    try {
      if (req.method === 'GET' && req.url === '/health') return send(200, 'ok');
      if (req.method !== 'POST' || !['/voice', '/call-ended'].includes(req.url)) return send(404, 'Not found');
      const form = await readForm(req);
      if (!form) return send(413, 'Too large');
      if (!signed(req, `${config.publicOrigin}${req.url}`, form)) return send(403, 'Invalid Twilio signature');
      if (typeof form.CallSid !== 'string' || !form.CallSid) return send(400, 'Missing CallSid');

      const reply = new twilio.twiml.VoiceResponse();
      if (req.url === '/voice') {
        const token = randomBytes(24).toString('hex');
        // Start the voice lookup now so it is usually ready when the stream connects.
        const voices = voicesForCall({ ...config, ...overrides, log });
        outcomes.delete(form.CallSid);
        remember(calls, form.CallSid, { token, voices }, CALL_START_MS);
        const stream = reply.connect({ action: '/call-ended', method: 'POST' }).stream({ url: `${socketOrigin}/media` });
        stream.parameter({ name: 'token', value: token });
      } else if (outcomes.get(form.CallSid) === 'completed') {
        reply.hangup();
      } else if (config.forwardTo) {
        reply.say('One moment. I am connecting you to someone who can help.');
        reply.dial(config.forwardTo);
      } else {
        reply.say('Sorry, we are having trouble right now. Please call back in a few minutes.');
        reply.hangup();
      }
      return send(200, reply.toString(), 'text/xml');
    } catch (error) {
      log.error(`Webhook failed: ${error.message}`);
      if (!res.headersSent) send(500, 'Error');
    }
  });

  const sockets = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => socket.destroy());
    const url = `${socketOrigin}/media`;
    // Twilio may sign the socket URL with a trailing slash.
    if (req.url !== '/media' || !(signed(req, url, {}) || signed(req, `${url}/`, {}))) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
      return;
    }
    sockets.handleUpgrade(req, socket, head, (ws) => {
      ws.on('error', () => ws.terminate());
      const startTimer = setTimeout(() => ws.terminate(), overrides.startTimeoutMs ?? 10_000);
      ws.once('close', () => clearTimeout(startTimer));
      const waitForStart = async (raw) => {
        const event = parseEvent(raw);
        if (event.event !== 'start') return;
        ws.off('message', waitForStart);
        clearTimeout(startTimer);
        const { callSid, customParameters } = event.start ?? {};
        const call = calls.get(callSid);
        // The signature on this socket is the same for every call, so also require the one-time token from /voice.
        if (!call || !sameToken(call.token, customParameters?.token)) {
          log.warn('Rejected a media stream with no matching call');
          ws.close(1008);
          return;
        }
        calls.delete(callSid);
        let outcome = 'failed';
        try {
          outcome = await bridgeCall({ ...config, ...overrides, log, twilio: ws, streamSid: event.start.streamSid, voices: call.voices });
        } catch (error) {
          log.error(`Call failed: ${error.message}`);
        }
        remember(outcomes, callSid, outcome, OUTCOME_MS);
        ws.close(1000);
      };
      ws.on('message', waitForStart);
    });
  });
  // Closing each call's Twilio socket also closes its ElevenLabs conversation.
  server.endCalls = () => {
    for (const ws of sockets.clients) ws.close(1001);
  };
  return server;
}
