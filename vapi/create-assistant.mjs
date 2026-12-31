#!/usr/bin/env node
/**
 * Create a Dec-31 safe Vapi AI inbound support assistant using ElevenLabs Flash v2.5.
 * Voice Library pick: Marcus (egdQA558M1sKeWXK6DIf), 2x credits, can vary by plan
 * For sales calls: Tim Hook (apOzcbHULxCnvWfHPd41), same credits
 * Infinity alternative (paid API):   Eddie  (l7kNoIfnJKPg7779LI2t)
 *
 * Usage:
 *   VAPI_API_KEY=... node vapi/create-assistant.mjs
 *   VAPI_API_KEY=... ELEVENLABS_VOICE_ID=l7kNoIfnJKPg7779LI2t node vapi/create-assistant.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const apiKey = process.env.VAPI_API_KEY;
if (!apiKey) {
  console.error('Missing VAPI_API_KEY environment variable.');
  process.exit(1);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'support-assistant.json'), 'utf8')
);

if (process.env.ELEVENLABS_VOICE_ID) {
  config.voice.voiceId = process.env.ELEVENLABS_VOICE_ID;
}

const res = await fetch('https://api.vapi.ai/assistant', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify(config),
});

const data = await res.json();
if (!res.ok) {
  console.error('Vapi API error:', res.status, data);
  process.exit(1);
}

console.log('Created Vapi assistant:', data.id, '| voiceId:', config.voice.voiceId);
