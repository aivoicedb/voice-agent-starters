// Runs the real server against local stand-ins for Twilio, ElevenLabs and AIVoiceDB. No network, no credentials.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import http from 'node:http';
import { after, test } from 'node:test';
import twilio from 'twilio';
import WebSocket, { WebSocketServer } from 'ws';
import { createServer, readConfig } from './server.mjs';
import { fetchJson, voicesForCall } from './voices.mjs';

const MARCUS = 'egdQA558M1sKeWXK6DIf';
const JOSEPH = '8fcyCHOzlKDlxh1InJSf';
const COLBY = 'XXxEgZQUteXm4aqJs5PQ';
const ORIGIN = 'https://calls.example.com';
const ENV = {
  PUBLIC_BASE_URL: ORIGIN,
  TWILIO_AUTH_TOKEN: 'offline-test-token',
  ELEVENLABS_API_KEY: 'offline-test',
  ELEVENLABS_AGENT_ID: 'agent_test',
};
const QUIET = { info() {}, warn() {}, error() {} };
const RETRY = { backoffMs: 1, timeoutMs: 1000 };

const servers = [];
after(() => {
  for (const server of servers) {
    server.closeAllConnections();
    server.close();
  }
});
async function listen(server) {
  servers.push(server);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return `http://127.0.0.1:${server.address().port}`;
}

/** Stand-in for /api/route. `statuses` are returned in order, then 200. */
async function fakeRoute(statuses = [], answer) {
  const seen = [];
  const url = await listen(http.createServer((req, res) => {
    seen.push(new URL(req.url, 'http://x').searchParams);
    res.writeHead(statuses[seen.length - 1] ?? 200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(answer ?? { primary: { voice_id: MARCUS }, alternatives: [{ voice_id: JOSEPH }, { voice_id: COLBY }] }));
  }));
  return { url: `${url}/api/route`, seen };
}

/** Stand-in for ElevenLabs. `onStart(socket, voiceId)` decides what each conversation does. */
async function fakeElevenLabs({ onStart = speak, signStatuses = [] } = {}) {
  const voices = [];
  const received = [];
  const keys = [];
  const server = http.createServer((req, res) => {
    keys.push(req.headers['xi-api-key']);
    res.writeHead(signStatuses[keys.length - 1] ?? 200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ signed_url: `ws://127.0.0.1:${server.address().port}/conversation` }));
  });
  new WebSocketServer({ server }).on('connection', (socket) => {
    socket.on('message', (raw) => {
      const message = JSON.parse(raw);
      if (message.type === 'conversation_initiation_client_data') {
        const voice = message.conversation_config_override?.tts?.voice_id ?? null;
        voices.push(voice);
        onStart(socket, voice);
      } else received.push(message);
    });
  });
  return { apiBase: await listen(server), voices, received, keys };
}
const metadata = (format = 'ulaw_8000') => JSON.stringify({
  type: 'conversation_initiation_metadata',
  conversation_initiation_metadata_event: { agent_output_audio_format: format, user_input_audio_format: format },
});
const audio = (text) => JSON.stringify({ type: 'audio', audio_event: { audio_base_64: text, event_id: 1 } });
function speak(socket) {
  socket.send(metadata());
  socket.send(audio('aGVsbG8='));
}

async function startApp({ eleven = {}, route, env = {} } = {}) {
  const elevenLabs = await fakeElevenLabs(eleven);
  const lookup = route ?? (await fakeRoute());
  const server = createServer(readConfig({ ...ENV, ...env }), {
    log: QUIET, routeUrl: lookup.url, apiBase: elevenLabs.apiBase, retry: RETRY, startTimeoutMs: 300, readyTimeoutMs: 1000,
  });
  return { base: await listen(server), server, elevenLabs, lookup };
}

function sign(path, params = {}, token = ENV.TWILIO_AUTH_TOKEN, origin = ORIGIN) {
  return twilio.getExpectedTwilioSignature(token, `${origin}${path}`, params);
}
function post(base, path, params, signature = sign(path, params), headers = {}) {
  return fetch(base + path, { method: 'POST', headers: { ...(signature && { 'X-Twilio-Signature': signature }), ...headers }, body: new URLSearchParams(params) });
}

/** Places a call the way Twilio does: webhook, then signed socket, then the start message. */
async function call(base, callSid = 'CA1', { token, signature = sign('/media', {}, undefined, 'wss://calls.example.com') } = {}) {
  const twiml = await (await post(base, '/voice', { CallSid: callSid })).text();
  const issued = /name="token" value="([^"]+)"/.exec(twiml)[1];
  const socket = new WebSocket(`${base.replace('http', 'ws')}/media`, { headers: { 'X-Twilio-Signature': signature } });
  const messages = [];
  socket.on('message', (raw) => {
    const message = JSON.parse(raw);
    messages.push(message);
    socket.emit(`got:${message.event}`, message);
    if (message.event === 'mark') socket.send(JSON.stringify(message));
  });
  await once(socket, 'open');
  socket.send(JSON.stringify({ event: 'connected' }));
  socket.send(JSON.stringify({ event: 'start', start: { streamSid: 'MZ1', callSid, customParameters: { token: token ?? issued } } }));
  return { socket, messages, twiml };
}
const ended = async (base, callSid = 'CA1') => (await post(base, '/call-ended', { CallSid: callSid })).text();

test('voice webhook: a correctly signed request gets a stream', async () => {
  const { base } = await startApp();
  const response = await post(base, '/voice', { CallSid: 'CA1', From: '+15550100' });
  assert.equal(response.status, 200);
  const twiml = await response.text();
  assert.match(twiml, /<Connect action="\/call-ended" method="POST"><Stream url="wss:\/\/calls\.example\.com\/media">/);
});

test('webhooks: missing, wrong, tampered and misdirected signatures are rejected', async () => {
  const { base, lookup } = await startApp();
  const good = { CallSid: 'CA1', From: '+15550100' };
  for (const path of ['/voice', '/call-ended']) {
    const cases = {
      missing: [good, null],
      garbage: [good, 'not-a-signature'],
      'another account token': [good, sign(path, good, 'someone-elses-token')],
      'changed field': [{ ...good, From: '+15559999' }, sign(path, good)],
      'added field': [{ ...good, Extra: '1' }, sign(path, good)],
      'added __proto__ field': [[...Object.entries(good), ['__proto__', 'x']], sign(path, good)],
      'signed for another path': [good, sign(path === '/voice' ? '/call-ended' : '/voice', good)],
      'signed for another host': [good, sign(path, good, undefined, 'https://evil.example.com'), { 'X-Forwarded-Host': 'evil.example.com' }],
    };
    for (const [name, [params, signature, headers]] of Object.entries(cases)) {
      assert.equal((await post(base, path, params, signature, headers)).status, 403, `${path}: ${name}`);
    }
  }
  assert.equal(lookup.seen.length, 0, 'rejected requests must not trigger a voice lookup');
});

test('webhooks: repeated form fields still validate, large bodies do not', async () => {
  const { base } = await startApp();
  const signature = sign('/voice', { CallSid: 'CA1', Tag: ['a', 'b'] });
  const body = new URLSearchParams([['CallSid', 'CA1'], ['Tag', 'a'], ['Tag', 'b']]);
  assert.equal((await fetch(`${base}/voice`, { method: 'POST', body, headers: { 'X-Twilio-Signature': signature } })).status, 200);
  const big = { CallSid: 'CA1', Pad: 'x'.repeat(70_000) };
  assert.equal((await post(base, '/voice', big)).status, 413);
  assert.equal((await fetch(`${base}/health`)).status, 200);
  assert.equal((await fetch(`${base}/voice`)).status, 404);
});

test('media socket: unsigned and wrongly signed handshakes are rejected, both signed URL forms are accepted', async () => {
  const { base } = await startApp();
  const url = `${base.replace('http', 'ws')}/media`;
  for (const headers of [{}, { 'X-Twilio-Signature': 'nope' }, { 'X-Twilio-Signature': sign('/media', {}, 'someone-elses-token', 'wss://calls.example.com') }]) {
    const socket = new WebSocket(url, { headers });
    const [error] = await once(socket, 'error');
    assert.match(error.message, /403/);
  }
  for (const path of ['/media', '/media/']) {
    const socket = new WebSocket(url, { headers: { 'X-Twilio-Signature': sign(path, {}, undefined, 'wss://calls.example.com') } });
    await once(socket, 'open');
    await once(socket, 'close'); // no start message, so the server hangs up
  }
});

test('media socket: a replayed signature without the one-time token never reaches ElevenLabs', async () => {
  const { base, elevenLabs } = await startApp();
  const { socket } = await call(base, 'CA1', { token: 'guess' });
  assert.equal((await once(socket, 'close'))[0], 1008);
  const first = await call(base, 'CA2');
  await once(first.socket, 'got:media');
  const replay = new WebSocket(`${base.replace('http', 'ws')}/media`, { headers: { 'X-Twilio-Signature': sign('/media', {}, undefined, 'wss://calls.example.com') } });
  await once(replay, 'open');
  const token = /name="token" value="([^"]+)"/.exec(first.twiml)[1];
  replay.send(JSON.stringify({ event: 'start', start: { streamSid: 'MZ2', callSid: 'CA2', customParameters: { token } } }));
  assert.equal((await once(replay, 'close'))[0], 1008);
  assert.deepEqual(elevenLabs.voices, [MARCUS]);
  first.socket.close();
});

test('call: audio flows both ways, barge-in clears, pings are answered, goodbye finishes, call ends', async () => {
  let agent;
  const { base, elevenLabs, lookup } = await startApp({ eleven: { onStart: (socket) => { agent = socket; speak(socket); } } });
  const { socket, messages } = await call(base);
  await once(socket, 'got:media');
  assert.deepEqual(messages[0], { event: 'media', media: { payload: 'aGVsbG8=' }, streamSid: 'MZ1' });
  socket.send('not json');
  socket.send(JSON.stringify({ event: 'media', media: { payload: 'Y2FsbGVy' } }));
  agent.send(JSON.stringify({ type: 'ping', ping_event: { event_id: 7 } }));
  agent.send(JSON.stringify({ type: 'interruption', interruption_event: {} }));
  await once(socket, 'got:clear');
  agent.close(1000);
  await once(socket, 'close');
  assert.equal(messages.at(-1).event, 'mark');
  assert.ok(elevenLabs.received.some((m) => m.user_audio_chunk === 'Y2FsbGVy'));
  assert.ok(elevenLabs.received.some((m) => m.type === 'pong' && m.event_id === 7));
  assert.deepEqual(elevenLabs.keys, ['offline-test']);
  assert.deepEqual(Object.fromEntries(lookup.seen[0]), { use_case: 'support', tier: 'any', platform: 'elevenlabs_sdk' });
  assert.match(await ended(base), /<Response><Hangup\/><\/Response>/);
});

test('voice fallback: a rejected voice moves to the next one and keeps what the caller said', async () => {
  const { base, elevenLabs } = await startApp({
    eleven: { onStart: (socket, voice) => (voice === JOSEPH ? setTimeout(speak, 50, socket) : socket.close(1008, 'voice not available')) },
  });
  const { socket } = await call(base);
  socket.send(JSON.stringify({ event: 'media', media: { payload: 'ZWFybHk=' } }));
  await once(socket, 'got:media');
  assert.deepEqual(elevenLabs.voices, [MARCUS, JOSEPH]);
  assert.ok(elevenLabs.received.some((m) => m.user_audio_chunk === 'ZWFybHk='));
  socket.close();
});

test("voice fallback: when overrides are not allowed, the agent's own voice answers", async () => {
  const { base, elevenLabs } = await startApp({ eleven: { onStart: (socket, voice) => (voice ? socket.close(1008) : speak(socket)) } });
  const { socket } = await call(base);
  await once(socket, 'got:media');
  assert.deepEqual(elevenLabs.voices, [MARCUS, JOSEPH, null]);
  socket.close();
});

test('voice fallback: caller audio survives a voice that starts and then fails before speaking', async () => {
  let first;
  const { base, elevenLabs } = await startApp({
    eleven: { onStart: (socket, voice) => { socket.send(metadata()); if (voice === MARCUS) first = socket; else setTimeout(() => socket.send(audio('aGVsbG8=')), 30); } },
  });
  const { socket } = await call(base);
  const heard = () => elevenLabs.received.filter((m) => m.user_audio_chunk === 'aGVscA==').length;
  while (!first) await new Promise(setImmediate);
  socket.send(JSON.stringify({ event: 'media', media: { payload: 'aGVscA==' } }));
  while (heard() < 1) await new Promise(setImmediate);
  first.close(1011);
  await once(socket, 'got:media');
  assert.equal(heard(), 2, 'both voices must receive it');
  socket.close();
});

test('malformed messages on either socket never crash the server', async () => {
  const odd = ['null', '1', '"x"', '[]', '{', '{"event":"start","start":null}', '{"event":"media","media":null}', '{"type":"audio","audio_event":null}', '{"type":"ping"}'];
  const { base } = await startApp({ eleven: { onStart: (socket) => { for (const text of odd) socket.send(text); speak(socket); } } });
  const early = new WebSocket(`${base.replace('http', 'ws')}/media`, { headers: { 'X-Twilio-Signature': sign('/media', {}, undefined, 'wss://calls.example.com') } });
  await once(early, 'open');
  for (const text of odd) early.send(text);
  await once(early, 'close');
  const { socket } = await call(base);
  for (const text of odd) socket.send(text);
  await once(socket, 'got:media');
  socket.close();
  assert.equal((await fetch(`${base}/health`)).status, 200);
});

test('shutdown closes the caller and the ElevenLabs conversation', async () => {
  let closed;
  const { base, server } = await startApp({ eleven: { onStart: (socket) => { closed = once(socket, 'close'); speak(socket); } } });
  const { socket } = await call(base);
  await once(socket, 'got:media');
  server.endCalls();
  assert.equal((await once(socket, 'close'))[0], 1001);
  await closed;
});

test('voice fallback: a conversation that never starts times out and moves on', async () => {
  const { base, elevenLabs } = await startApp({ eleven: { onStart: (socket, voice) => voice === MARCUS || speak(socket) } });
  const { socket } = await call(base);
  await once(socket, 'got:media');
  assert.deepEqual(elevenLabs.voices, [MARCUS, JOSEPH]);
  socket.close();
});

test('failed call: every voice fails, so the caller is forwarded or hears an apology', async () => {
  const eleven = { onStart: (socket) => socket.close(1011) };
  const plain = await startApp({ eleven });
  await once((await call(plain.base)).socket, 'close');
  assert.equal(plain.elevenLabs.voices.length, 3);
  assert.match(await ended(plain.base), /Sorry, we are having trouble/);
  const forwarding = await startApp({ eleven, env: { FALLBACK_PHONE_NUMBER: '+15550100123' } });
  await once((await call(forwarding.base)).socket, 'close');
  assert.match(await ended(forwarding.base), /<Dial>\+15550100123<\/Dial>/);
});

test('failed call: a drop after the caller heard the agent does not restart the conversation', async () => {
  const { base, elevenLabs } = await startApp({ eleven: { onStart: (socket) => { speak(socket); setTimeout(() => socket.terminate(), 30); } } });
  const { socket } = await call(base);
  await once(socket, 'close');
  assert.deepEqual(elevenLabs.voices, [MARCUS]);
  assert.match(await ended(base), /Sorry, we are having trouble/);
});

test('failed call: the wrong audio format stops at once instead of playing noise', async () => {
  const { base, elevenLabs } = await startApp({ eleven: { onStart: (socket) => socket.send(metadata('pcm_16000')) } });
  const { socket, messages } = await call(base);
  await once(socket, 'close');
  assert.equal(elevenLabs.voices.length, 1);
  assert.equal(messages.length, 0);
});

test('retries: a brief ElevenLabs outage is retried, a bad key is not', async () => {
  const flaky = await startApp({ eleven: { signStatuses: [503, 429] } });
  const { socket } = await call(flaky.base);
  await once(socket, 'got:media');
  assert.equal(flaky.elevenLabs.keys.length, 3);
  socket.close();
  const denied = await startApp({ eleven: { signStatuses: [401, 401, 401, 401] } });
  await once((await call(denied.base)).socket, 'close');
  assert.equal(denied.elevenLabs.keys.length, 1);
  assert.equal(denied.elevenLabs.voices.length, 0);
});

test('caller hangs up: the ElevenLabs conversation is closed, so it stops costing credits', async () => {
  let closed;
  const { base } = await startApp({ eleven: { onStart: (socket) => { closed = once(socket, 'close'); speak(socket); } } });
  const { socket } = await call(base);
  await once(socket, 'got:media');
  socket.close();
  await closed;
});

test('voice lookup: retries, falls back, pins and respects the 1x tier', async () => {
  const pick = (route, extra = {}) => voicesForCall({ useCase: 'support', tier: 'any', routeUrl: route.url, retry: RETRY, log: QUIET, ...extra });
  // The first two IDs are not in the built-in list, so this only passes if the live answer is really used.
  const live = { primary: { voice_id: COLBY }, alternatives: [{ voice_id: 'l7kNoIfnJKPg7779LI2t' }, { voice_id: MARCUS }] };
  assert.deepEqual(await pick(await fakeRoute([], live), { tier: '1x' }), [COLBY, 'l7kNoIfnJKPg7779LI2t', null]);
  const flaky = await fakeRoute([503]);
  assert.deepEqual(await pick(flaky), [MARCUS, JOSEPH, null]);
  assert.equal(flaky.seen.length, 2);
  const down = await fakeRoute([500, 500, 500]);
  assert.deepEqual(await pick(down), [MARCUS, JOSEPH, null]);
  assert.deepEqual(await pick(await fakeRoute([500, 500, 500]), { tier: '1x' }), [JOSEPH, null]);
  const refused = await fakeRoute([400]);
  assert.deepEqual(await pick(refused), [MARCUS, JOSEPH, null]);
  assert.equal(refused.seen.length, 1, 'a 400 is not retried');
  assert.deepEqual(await pick(await fakeRoute([], { primary: { voice_id: '../bad' } })), [MARCUS, JOSEPH, null]);
  assert.deepEqual(await pick(await fakeRoute(), { pinnedVoiceId: JOSEPH }), [JOSEPH, MARCUS, null]);
});

test('errors never include the API key or a signed URL', async () => {
  const { apiBase } = await fakeElevenLabs({ signStatuses: [401] });
  await assert.rejects(fetchJson(`${apiBase}/x?token=secret`, { headers: { 'xi-api-key': 'secret' }, ...RETRY }), (error) => !error.message.includes('secret'));
});

test('config: missing and malformed settings stop the server with a clear message', () => {
  assert.throws(() => readConfig({}), /PUBLIC_BASE_URL, TWILIO_AUTH_TOKEN, ELEVENLABS_API_KEY, ELEVENLABS_AGENT_ID/);
  for (const bad of [{ PUBLIC_BASE_URL: 'http://calls.example.com' }, { PUBLIC_BASE_URL: 'https://calls.example.com/voice' }, { PUBLIC_BASE_URL: 'calls' }, { FALLBACK_PHONE_NUMBER: '555-0100' }, { VOICE_TIER: '3x' }]) {
    assert.throws(() => readConfig({ ...ENV, ...bad }), new RegExp(Object.keys(bad)[0]));
  }
});
