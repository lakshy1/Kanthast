// Pure audio helpers for Voice Practice: when has the student finished, and the WAV that goes to the server.

export const RATE = 16000;

/** Averages samples down to `to` Hz. */
export function downsample(samples, from, to = RATE) {
  if (from <= to) return samples;
  const ratio = from / to;
  const out = new Float32Array(Math.floor(samples.length / ratio));
  for (let i = 0; i < out.length; i += 1) {
    const start = Math.floor(i * ratio);
    const end = Math.min(Math.floor((i + 1) * ratio), samples.length);
    let sum = 0;
    for (let j = start; j < end; j += 1) sum += samples[j];
    out[i] = sum / (end - start);
  }
  return out;
}

/** 16-bit mono WAV from float chunks. */
export function encodeWav(chunks, rate = RATE) {
  const length = chunks.reduce((n, c) => n + c.length, 0);
  const view = new DataView(new ArrayBuffer(44 + length * 2));
  const text = (at, s) => { for (let i = 0; i < s.length; i += 1) view.setUint8(at + i, s.charCodeAt(i)); };
  text(0, "RIFF"); view.setUint32(4, 36 + length * 2, true); text(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true); text(36, "data"); view.setUint32(40, length * 2, true);
  let at = 44;
  for (const chunk of chunks) {
    for (const sample of chunk) {
      view.setInt16(at, Math.max(-1, Math.min(1, sample)) * 0x7fff, true);
      at += 2;
    }
  }
  return new Uint8Array(view.buffer);
}

export function toBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/**
 * Listens to loudness, block by block, and says when the student has finished. The room's own noise sets
 * the bar. A short answer gets a longer pause before it counts as finished, because a student who has said
 * a few words is often still thinking.
 *
 * `push(rms, ms)` returns "start" (speech began), "end" (finished), "silent" (nothing said) or "full".
 */
export function createEndpointer({ silentAfter = 9000, longest = 60000, shortPause = 1600, pause = 1050, shortSpeech = 2600 } = {}) {
  let noise = 0.01;
  let elapsed = 0;
  let loud = 0;
  let quiet = 0;
  let speech = 0;
  let started = false;
  let done = false;
  return {
    get started() { return started; },
    push(rms, ms) {
      if (done) return null;
      elapsed += ms;
      const bar = Math.min(Math.max(noise * 2.8, 0.014), 0.09);
      const speaking = rms > bar;
      // the noise level follows quiet blocks quickly down and slowly up, and ignores speech
      if (!speaking) noise = rms < noise ? rms * 0.5 + noise * 0.5 : rms * 0.08 + noise * 0.92;
      if (!started) {
        loud = speaking ? loud + ms : 0;
        if (loud >= 120) { started = true; speech = loud; return "start"; }
        if (elapsed >= silentAfter) { done = true; return "silent"; }
        return null;
      }
      if (speaking) { speech += ms; quiet = 0; } else quiet += ms;
      if (quiet >= (speech < shortSpeech ? shortPause : pause)) { done = true; return "end"; }
      if (elapsed >= longest) { done = true; return "full"; }
      return null;
    },
  };
}
