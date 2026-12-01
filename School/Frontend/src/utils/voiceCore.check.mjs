// node src/utils/voiceCore.check.mjs
import assert from "node:assert/strict";
import { createEndpointer, downsample, encodeWav, toBase64 } from "./voiceCore.js";

/** Feeds `[loudness, milliseconds]` stretches in 40 ms blocks; returns what happened and when. */
function run(stretches, options) {
  const ep = createEndpointer(options);
  const events = [];
  let at = 0;
  for (const [rms, ms] of stretches) {
    for (let t = 0; t < ms; t += 40) { at += 40; const e = ep.push(rms, 40); if (e) events.push([e, at]); }
  }
  return events;
}
const ROOM = 0.004;
const VOICE = 0.12;

// Nobody speaks.
assert.deepEqual(run([[ROOM, 10000]]), [["silent", 9000]]);
// A cough-length blip is not speech.
assert.deepEqual(run([[ROOM, 500], [VOICE, 80], [ROOM, 9000]])[0][0], "silent");
// A long answer ends about a second after the last word.
let events = run([[ROOM, 600], [VOICE, 4000], [ROOM, 3000]]);
assert.deepEqual(events.map((e) => e[0]), ["start", "end"]);
assert.ok(events[1][1] - 4600 >= 1050 && events[1][1] - 4600 <= 1120, String(events[1][1]));
// A few words then a thinking pause: wait longer, and keep listening if they carry on.
events = run([[ROOM, 400], [VOICE, 900], [ROOM, 1300], [VOICE, 3000], [ROOM, 2000]]);
assert.deepEqual(events.map((e) => e[0]), ["start", "end"]);
assert.ok(events[1][1] > 5600, "the thinking pause did not end the turn");
// A noisy room raises the bar, so its hum is not taken for speech.
assert.deepEqual(run([[0.012, 9500]]).map((e) => e[0]), ["silent"]);
// Someone who never stops is cut at the limit.
assert.equal(run([[VOICE, 70000]]).at(-1)[0], "full");

assert.equal(downsample(new Float32Array(4800), 48000).length, 1600);
assert.deepEqual([...downsample(new Float32Array([1, 0, 1, 0]), 32000)], [0.5, 0.5]);
const wav = encodeWav([new Float32Array([0, 1, -1]), new Float32Array([2])]);
assert.equal(wav.length, 44 + 8);
assert.ok(toBase64(wav).startsWith("UklGR"), "the server expects a WAV");
assert.equal(new DataView(wav.buffer).getInt16(44 + 6, true), 32767, "loud samples are clipped, not wrapped");

console.log("voice ok");
