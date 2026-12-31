// Runs the Vapi and Retell launchers with fetch replaced, so nothing is created in any account.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function run(script, env = {}, reply = { status: 201, body: { id: 'a1', agent_id: 'a1' } }) {
  const stub = `globalThis.fetch = async (url, init) => {
    console.log('SENT ' + JSON.stringify({ url, headers: init.headers, body: JSON.parse(init.body) }));
    return new Response(${JSON.stringify(JSON.stringify(reply.body))}, { status: ${reply.status} });
  };`;
  const clean = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(VAPI|RETELL|ELEVENLABS)_/.test(name)));
  const result = spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(stub)}`, path.join(root, script)], { env: { ...clean, ...env }, encoding: 'utf8' });
  const line = result.stdout.split('\n').find((text) => text.startsWith('SENT '));
  return { ...result, sent: line && JSON.parse(line.slice(5)) };
}

const RETELL = { RETELL_API_KEY: 'offline-test', RETELL_LLM_ID: 'llm_1', RETELL_VOICE_ID: ' voice_1 ' };

test('vapi: sends the assistant with the default voice, or your override', () => {
  const { status, sent } = run('vapi/create-assistant.mjs', { VAPI_API_KEY: 'offline-test' });
  assert.equal(status, 0);
  assert.equal(sent.url, 'https://api.vapi.ai/assistant');
  assert.equal(sent.headers.Authorization, 'Bearer offline-test');
  assert.deepEqual(sent.body.voice, { provider: '11labs', voiceId: 'egdQA558M1sKeWXK6DIf', model: 'eleven_flash_v2_5' });
  const custom = run('vapi/create-assistant.mjs', { VAPI_API_KEY: 'offline-test', ELEVENLABS_VOICE_ID: 'l7kNoIfnJKPg7779LI2t' });
  assert.equal(custom.sent.body.voice.voiceId, 'l7kNoIfnJKPg7779LI2t');
});

test('retell: sends the agent with your workspace voice and LLM', () => {
  const { status, sent } = run('retell/create-agent.mjs', RETELL);
  assert.equal(status, 0);
  assert.equal(sent.url, 'https://api.retellai.com/create-agent');
  assert.equal(sent.body.voice_id, 'voice_1');
  assert.deepEqual(sent.body.response_engine, { type: 'retell-llm', llm_id: 'llm_1' });
});

test('both launchers: missing settings send nothing, and API errors exit with 1', () => {
  assert.deepEqual([run('vapi/create-assistant.mjs')].map((r) => [r.status, r.sent]), [[1, undefined]]);
  for (const name of Object.keys(RETELL)) {
    const { status, sent } = run('retell/create-agent.mjs', { ...RETELL, [name]: '' });
    assert.deepEqual([status, sent], [1, undefined], name);
  }
  const placeholder = run('retell/create-agent.mjs', { ...RETELL, RETELL_VOICE_ID: 'REPLACE_WITH_RETELL_VOICE_ID' });
  assert.deepEqual([placeholder.status, placeholder.sent], [1, undefined]);
  const denied = { status: 401, body: { message: 'Unauthorized' } };
  assert.equal(run('vapi/create-assistant.mjs', { VAPI_API_KEY: 'offline-test' }, denied).status, 1);
  assert.equal(run('retell/create-agent.mjs', RETELL, denied).status, 1);
});
