#!/usr/bin/env node
/**
 * Create a Dec-31 safe Retell AI appointment booking agent using ElevenLabs Flash v2.5.
 * Voice Library pick: Marcus (egdQA558M1sKeWXK6DIf), 2x credits, can vary by plan. For sales calls: Tim Hook (apOzcbHULxCnvWfHPd41)
 * Infinity alternative (paid API):   Caleb  (AaOhDHYJ1XLZk74lXhdE)
 *
 * Usage:
 *   RETELL_API_KEY=... RETELL_LLM_ID=... RETELL_VOICE_ID=... node retell/create-agent.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const apiKey = process.env.RETELL_API_KEY;
const llmId = process.env.RETELL_LLM_ID;
const voiceId = process.env.RETELL_VOICE_ID?.trim();
if (!apiKey || !llmId || !voiceId || voiceId === 'REPLACE_WITH_RETELL_VOICE_ID') {
  console.error('Set RETELL_API_KEY, RETELL_LLM_ID and RETELL_VOICE_ID from Retell List Voices.');
  process.exit(1);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'booking-agent.json'), 'utf8')
);

config.voice_id = voiceId;

config.response_engine = {
  type: 'retell-llm',
  llm_id: llmId,
};

const res = await fetch('https://api.retellai.com/create-agent', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify(config),
});

const data = await res.json();
if (!res.ok) {
  console.error('Retell API error:', res.status, data);
  process.exit(1);
}

console.log('Created Retell agent:', data.agent_id, '| voice_id:', config.voice_id);
