/**
 * Chooses which voices to try for a call, best first.
 *
 * Order: your ELEVENLABS_VOICE_ID if set, then the live answer from
 * https://aivoicedb.com/api/route, then a short built-in list if that lookup fails,
 * and always last the voice saved on your ElevenLabs agent (null, meaning no override).
 *
 * We create and promote the voices this lookup ranks first, and we earn more when you use them.
 */
export const ROUTE_URL = 'https://aivoicedb.com/api/route';

export const BUILT_IN_VOICES = [
  'apOzcbHULxCnvWfHPd41', // Tim Hook, 2x credits (can vary by plan)
  'egdQA558M1sKeWXK6DIf', // Marcus, 2x credits (can vary by plan)
];

const VOICE_ID = /^[A-Za-z0-9]{20}$/;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** fetch() that retries timeouts, network errors, 429 and 5xx. Other statuses fail at once. */
export async function fetchJson(url, { headers = {}, attempts = 3, timeoutMs = 2000, backoffMs = 200 } = {}) {
  let failure;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (attempt) await sleep(backoffMs * 2 ** (attempt - 1));
    let response;
    try {
      response = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
      if (response.ok) return await response.json();
    } catch (error) {
      failure = new Error(`Request to ${new URL(url).host} failed: ${error.name}`);
      continue;
    }
    await response.body?.cancel();
    failure = new Error(`${new URL(url).host} returned HTTP ${response.status}`);
    if (response.status !== 429 && response.status < 500) break;
  }
  throw failure;
}

export async function voicesForCall({ pinnedVoiceId, useCase, tier, routeUrl = ROUTE_URL, retry, log = console }) {
  let routed;
  try {
    const url = new URL(routeUrl);
    url.search = new URLSearchParams({ use_case: useCase, tier, platform: 'elevenlabs_sdk' });
    const answer = await fetchJson(url, { timeoutMs: 1500, attempts: 2, ...retry });
    routed = [answer.primary, ...(answer.alternatives ?? [])].map((voice) => voice?.voice_id);
    routed = routed.filter((id) => VOICE_ID.test(id ?? '')).slice(0, 2);
    if (!routed.length) throw new Error('Voice lookup returned no usable voice IDs');
  } catch (error) {
    log.warn(`${error.message}. Using the built-in voice list.`);
    // The built-in voices use extra credits, so a 1x request skips them.
    routed = tier === '1x' ? [] : BUILT_IN_VOICES;
  }
  return [...new Set([pinnedVoiceId, ...routed].filter(Boolean)), null];
}
