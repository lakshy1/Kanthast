// Gets Elena's voice for a line as cheaply as possible: a line voiced moments ago or being voiced now, then a
// stored shared line, and only then the speech model, which counts against the student's daily allowance.
import SpeechClip from "../models/SpeechClip.js";
import { releaseSpeech, reserveSpeech } from "./doubtQuota.js";
import { clipKey, speak, spokenNow } from "./vivaAi.js";

/** A base64 WAV of `text`. Throws { code: "voice_limit" } when today's allowance is used up. */
export async function voiceFor(user, text, keep = false) {
  const recent = spokenNow(text);
  if (recent) return recent;
  if (keep) {
    const clip = await SpeechClip.findOne({ key: clipKey(text) }).select("audio").lean();
    if (clip) return Buffer.from(clip.audio.buffer ?? clip.audio).toString("base64");
  }
  const quota = await reserveSpeech(user);
  if (!quota.ok) throw Object.assign(new Error("Today's natural voice is used up"), { code: "voice_limit" });
  try {
    const audio = await speak(text);
    if (keep) SpeechClip.updateOne({ key: clipKey(text) }, { $setOnInsert: { audio: Buffer.from(audio, "base64") } }, { upsert: true }).catch(() => {});
    return audio;
  } catch (error) {
    await releaseSpeech(user._id, quota.day).catch(() => {});
    throw error;
  }
}

/**
 * Starts voicing a reply's first lines as soon as the server knows them, so they are ready, or nearly, when the
 * browser asks. Failures are ignored here: the browser's own request will see them.
 */
export function warmSpeech(user, lines = [], count = 2) {
  for (const { text, keep } of lines.slice(0, count)) voiceFor(user, text, keep).catch(() => {});
}
