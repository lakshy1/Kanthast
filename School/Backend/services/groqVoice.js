// Groq's voice models for Elena: Orpheus reads her lines aloud and Whisper hears the student. GROQ_API_KEYS lists
// one or more keys (comma separated). Each key has its own free limits, about 100 spoken lines a day, so a key that
// reaches a limit rests until Groq says it may be used again and the next key carries on.

const base = () => (process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1").trim().replace(/\/+$/, "");
const keys = () => [...new Set(String(process.env.GROQ_API_KEYS || process.env.GROQ_API_KEY || "").split(",").map((k) => k.trim()).filter(Boolean))];

export const groqConfigured = () => keys().length > 0;
export const ttsModel = () => (process.env.GROQ_TTS_MODEL || "canopylabs/orpheus-v1-english").trim();
/** Diana kept the steadiest pitch from line to line of the English voices (measured 4 December 2026). */
export const ttsVoice = () => (process.env.GROQ_TTS_VOICE || "diana").trim();
const sttModel = () => (process.env.GROQ_STT_MODEL || "whisper-large-v3-turbo").trim();
export const MAX_TTS_CHARS = 200; // Orpheus takes at most 200 characters a request

// When each key may be used again. Speech and listening have separate limits, so they rest separately.
const resting = new Map();
const restKey = (key, kind, ms) => resting.set(`${kind}:${key}`, Date.now() + ms);
const restingFor = (key, kind) => Math.max(0, (resting.get(`${kind}:${key}`) || 0) - Date.now());
/** For tests: forget every rest. */
export const resetGroqRests = () => resting.clear();

/** Groq's "14m24s", "2.2s", "1h3m" or "350ms", or plain seconds, in milliseconds. */
export function duration(value) {
  const text = String(value ?? "").trim();
  if (!text) return 0;
  if (/^\d+(\.\d+)?$/.test(text)) return Number(text) * 1000;
  let ms = 0;
  for (const [, n, unit] of text.matchAll(/(\d+(?:\.\d+)?)(ms|h|m|s)/g)) ms += Number(n) * { ms: 1, s: 1000, m: 60000, h: 3600000 }[unit];
  return ms;
}

/** True while some key can still speak, so a session can choose one voice for its whole length. */
export const groqCanSpeak = () => keys().some((key) => restingFor(key, "tts") === 0);

const failure = (message, code, status) => Object.assign(new Error(message), { code, status });

/**
 * One request, tried on each key that is not resting. A limit rests that key for as long as Groq asks; a slow or
 * failing server moves on to the next key; a bad request is not retried. Throws { code: "voice_limit" } when every
 * key is out for longer than a minute (the day's lines are used up), else the last error.
 */
async function call(kind, path, { json, form, attemptMs }, timeoutMs) {
  const all = keys();
  if (!all.length) throw failure("GROQ_API_KEYS is missing", "no_voice");
  const deadline = Date.now() + timeoutMs;
  let last = null;
  for (let round = 0; round < 2; round += 1) {
    for (const key of all) {
      const left = deadline - Date.now();
      if (left < 300) break;
      if (restingFor(key, kind) > 0) continue;
      let response;
      try {
        response = await fetch(`${base()}${path}`, {
          method: "POST",
          headers: { Authorization: `Bearer ${key}`, ...(json ? { "Content-Type": "application/json" } : {}) },
          body: json ? JSON.stringify(json) : form(),
          signal: AbortSignal.timeout(Math.min(left, attemptMs)),
        });
      } catch (error) {
        last = error;
        continue;
      }
      if (response.ok) {
        // the key's last request for now: rest it before Groq has to refuse one
        if (response.headers.get("x-ratelimit-remaining-requests") === "0") restKey(key, kind, duration(response.headers.get("x-ratelimit-reset-requests")) || 60_000);
        return response;
      }
      const detail = await response.json().catch(() => ({}));
      last = failure(detail?.error?.message || `Groq ${kind} failed (${response.status})`, "voice_busy", response.status);
      if (response.status === 429) {
        // which limit (per minute, or the free plan's 3,600 characters a day) is the clue when Elena loses her voice
        console.warn(`Groq ${kind} limit: ${String(last.message).replace(/org_\w+/g, "org").slice(0, 200)}`);
        const daily = response.headers.get("x-ratelimit-remaining-requests") === "0";
        const wait = duration(response.headers.get("retry-after"))
          || duration(response.headers.get(daily ? "x-ratelimit-reset-requests" : "x-ratelimit-reset-tokens"))
          // a key whose day is used up says so only in words ("Please try again in 28m24s"): rest it that long
          || duration(String(last.message).match(/try again in ([\d.hms]+)/)?.[1])
          || 10_000;
        restKey(key, kind, wait);
      } else if (response.status === 401 || response.status === 403 || /terms acceptance/i.test(last.message)) {
        restKey(key, kind, 3_600_000); // a revoked key, or terms not accepted: no use asking again soon
      } else if (response.status < 500) {
        throw last; // the request itself is wrong; another key will not fix it
      }
    }
    // every key is resting: wait for the first one if it is back before the deadline (a per-minute limit), since
    // giving up here makes the browser finish the session in a different voice
    const soonest = Math.min(...all.map((key) => restingFor(key, kind)));
    if (soonest === 0 || Date.now() + soonest > deadline - 500) break;
    await new Promise((done) => setTimeout(done, soonest));
  }
  if (Math.min(...all.map((key) => restingFor(key, kind))) > 60_000) throw failure("Elena's voice has reached today's limit", "voice_limit");
  throw last || failure(`Groq ${kind} is busy`, "voice_busy");
}

/** Elena's voice for one line of at most 200 characters, as WAV bytes. */
export async function groqSpeak(text, timeoutMs = 9000) {
  if (String(text).length > MAX_TTS_CHARS) throw failure(`A spoken line is limited to ${MAX_TTS_CHARS} characters`, "voice_busy");
  const response = await call("tts", "/audio/speech", { json: { model: ttsModel(), voice: ttsVoice(), input: text, response_format: "wav" }, attemptMs: 4000 }, timeoutMs); // a line takes 0.4 to 1.6 s; a stalled one moves to the next key
  return Buffer.from(await response.arrayBuffer());
}

/**
 * What the student said in a WAV (base64), word for word. `hint` (the question, or the topic) helps Whisper spell
 * the subject's terms. An empty string means no speech was heard.
 */
export async function groqHear(wavBase64, hint = "", timeoutMs = 8000) {
  const audio = Buffer.from(wavBase64, "base64");
  const form = () => {
    const body = new FormData();
    body.append("file", new Blob([audio], { type: "audio/wav" }), "answer.wav");
    body.append("model", sttModel());
    body.append("language", "en");
    body.append("temperature", "0");
    body.append("response_format", "verbose_json");
    if (hint) body.append("prompt", String(hint).slice(0, 600));
    return body;
  };
  const response = await call("stt", "/audio/transcriptions", { form, attemptMs: 5000 }, timeoutMs);
  return heardText(await response.json());
}

// What Whisper is known to write for a clip with no speech in it.
const SILENCE_WORDS = /^(thank you|thanks|thanks for watching|you|bye|so|okay)[.!]?$/i;

/**
 * Whisper's words without the parts it made up: a segment it rates as probably not speech and is also unsure of
 * (Whisper's own defaults, 0.6 and -1), one that repeats itself in a loop (compression ratio over 2.4, also its
 * default), and its stock "Thank you." for a quiet clip.
 */
export function heardText(result) {
  const segments = Array.isArray(result?.segments) ? result.segments : null;
  if (!segments) return String(result?.text || "").trim();
  const kept = segments.filter((s) => !(Number(s.no_speech_prob) > 0.6 && Number(s.avg_logprob) < -1) && !(Number(s.compression_ratio) > 2.4));
  const text = kept.map((s) => String(s.text || "").trim()).join(" ").replace(/\s+/g, " ").trim();
  if (SILENCE_WORDS.test(text) && kept.every((s) => Number(s.no_speech_prob) > 0.3)) return "";
  return text;
}
