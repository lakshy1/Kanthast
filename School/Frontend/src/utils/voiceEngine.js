// The browser half of Voice Practice: Elena's voice, the microphone, and the device's own speech tools.
import { RATE, createEndpointer, downsample, encodeWav, toBase64 } from "./voiceCore";

const AudioCtx = () => window.AudioContext || window.webkitAudioContext;
export const Recognition = () => window.SpeechRecognition || window.webkitSpeechRecognition;
export const canRecord = () => Boolean(navigator.mediaDevices?.getUserMedia && AudioCtx());
/** Phones cannot run the device's captions and a recording at once. */
export const isPhone = () => navigator.userAgentData?.mobile ?? /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

// ── Speaking ────────────────────────────────────────────────────────────

/** The most natural English voice the device has, preferring Indian English. */
function deviceVoice() {
  const rank = (v) => (/natural|neural|online/i.test(v.name) ? 40 : 0) + (v.lang?.replace("_", "-") === "en-IN" ? 30 : v.lang?.startsWith("en") ? 10 : -100)
    + (/neerja|veena|heera|google uk english female|samantha|sonia|aria|jenny|female/i.test(v.name) ? 20 : 0) + (/google/i.test(v.name) ? 5 : 0);
  return [...(window.speechSynthesis?.getVoices() || [])].filter((v) => v.lang?.startsWith("en")).sort((a, b) => rank(b) - rank(a))[0] || null;
}

/**
 * Plays Elena's lines. With `fetchSpeech` (the server's natural voice) each line is fetched ahead and played
 * from memory; if that fails, or is not set up, the device reads the line. Create it inside a tap, so
 * phones allow sound.
 */
export function createSpeaker({ fetchSpeech, natural }) {
  const Ctx = AudioCtx();
  const ctx = Ctx ? new Ctx() : null;
  ctx?.resume?.().catch(() => {});
  window.speechSynthesis?.getVoices();
  const cache = new Map();
  let useServer = Boolean(natural && ctx);
  let muted = false;
  let turn = 0;
  let halt = null; // ends whatever is playing now

  const load = (line) => {
    if (!useServer) return Promise.resolve(null);
    if (!cache.has(line.key)) {
      cache.set(line.key, fetchSpeech(line)
        .then((base64) => ctx.decodeAudioData(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)).buffer))
        .catch((error) => {
          cache.delete(line.key);
          if (error.code === "no_voice") useServer = false;
          return null;
        }));
    }
    return cache.get(line.key);
  };

  const until = (start) => new Promise((done) => {
    let over = false;
    const finish = () => { if (!over) { over = true; halt = null; done(); } };
    halt = start(finish) || finish;
  });
  const playBuffer = (buffer) => until((done) => {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.onended = done;
    source.start();
    return () => { try { source.stop(); } catch { /* already ended */ } done(); };
  });
  const readAloud = (text) => until((done) => {
    const synth = window.speechSynthesis;
    // some browsers never report the end of a line
    const safety = setTimeout(done, 2500 + text.length * 90);
    if (!synth) { clearTimeout(safety); const t = setTimeout(done, Math.min(3000, 600 + text.length * 30)); return () => { clearTimeout(t); done(); }; }
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = deviceVoice();
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang || "en-IN";
    utterance.rate = 1.02;
    utterance.onend = utterance.onerror = () => { clearTimeout(safety); done(); };
    window.__elenaUtterance = utterance; // kept, or Chrome may drop it before it ends
    synth.speak(utterance);
    return () => { clearTimeout(safety); synth.cancel(); done(); };
  });
  const quiet = (ms) => until((done) => { const t = setTimeout(done, ms); return () => { clearTimeout(t); done(); }; });

  const stop = () => { turn += 1; halt?.(); window.speechSynthesis?.cancel(); };

  return {
    /** Without the server's voice, the device reads every line. */
    useDevice() { useServer = false; },
    /** Fetches lines in the background, in order. Stops at the first that fails, so a busy voice is not hammered. */
    async prepare(lines) {
      for (const line of lines) {
        if (ctx?.state === "closed" || !(await load(line))) return;
      }
    },
    async say(lines) {
      stop();
      const mine = turn;
      for (let i = 0; i < lines.length && mine === turn; i += 1) {
        if (muted) { await quiet(Math.min(2600, 700 + lines[i].text.length * 28)); continue; }
        lines.slice(i + 1, i + 3).forEach(load);
        // A line that is slow to arrive is read by the device instead of leaving a gap.
        const buffer = await Promise.race([load(lines[i]), new Promise((done) => setTimeout(() => done(null), 4500))]);
        if (mine !== turn) return;
        if (buffer) await playBuffer(buffer);
        else await readAloud(lines[i].text);
      }
    },
    /** Cuts Elena off; the conversation carries straight on. */
    stop,
    mute(value) { muted = value; if (value) halt?.(); },
    close() { stop(); ctx?.close?.().catch(() => {}); },
  };
}

// ── Listening ───────────────────────────────────────────────────────────

/** One open microphone for the whole session, so there is no start-up gap before each answer. */
export async function openMic() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
  const Ctx = AudioCtx();
  const ctx = new Ctx();
  await ctx.resume().catch(() => {});
  const source = ctx.createMediaStreamSource(stream);
  // shortcut: ScriptProcessor is old but runs everywhere under this page's script policy; move to an AudioWorklet file if browsers drop it
  const node = ctx.createScriptProcessor(2048, 1, 1);
  let sink = null;
  node.onaudioprocess = (event) => sink?.(event.inputBuffer.getChannelData(0));
  source.connect(node);
  node.connect(ctx.destination);

  return {
    /** Records one answer. `done` resolves { audio } (base64 WAV), { silent } or null when cancelled. */
    listen({ onLevel, onStart } = {}) {
      const endpointer = createEndpointer();
      let chunks = [];
      let kept = 0;
      let settle;
      const done = new Promise((resolve) => { settle = resolve; });
      const end = (value) => { sink = null; onLevel?.(0); settle(value); };
      const answer = () => end(endpointer.started ? { audio: toBase64(encodeWav(chunks)) } : { silent: true });
      sink = (data) => {
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) sum += data[i] * data[i];
        const rms = Math.sqrt(sum / data.length);
        onLevel?.(rms);
        const block = downsample(new Float32Array(data), ctx.sampleRate);
        chunks.push(block);
        kept += block.length;
        const event = endpointer.push(rms, (data.length / ctx.sampleRate) * 1000);
        // before the first word only the last half second is kept, so it is not clipped
        if (!endpointer.started) while (kept > RATE / 2 && chunks.length > 1) kept -= chunks.shift().length;
        if (event === "start") onStart?.();
        else if (event === "end" || event === "full") answer();
        else if (event === "silent") end({ silent: true });
      };
      return { done, finish: answer, cancel: () => end(null) };
    },
    setMuted(value) { stream.getAudioTracks().forEach((track) => { track.enabled = !value; }); },
    close() {
      sink = null;
      node.disconnect();
      source.disconnect();
      stream.getTracks().forEach((track) => track.stop());
      ctx.close().catch(() => {});
    },
  };
}

/** The device's live captions. `onText` gets everything heard since `start`. Returns null where unsupported. */
export function createCaptions(onText) {
  const Kind = Recognition();
  if (!Kind) return null;
  let current = null;
  let kept = "";
  const stop = () => { const rec = current; current = null; try { rec?.stop(); } catch { /* not running */ } };
  const launch = () => {
    const rec = new Kind();
    rec.lang = "en-IN";
    rec.continuous = true;
    rec.interimResults = true;
    let finals = "";
    rec.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        if (event.results[i].isFinal) finals += `${event.results[i][0].transcript} `;
        else interim += event.results[i][0].transcript;
      }
      onText(`${kept} ${finals} ${interim}`.replace(/\b(a{2,}|u+h+|u+m+|e+r+m|h+m+)\b/gi, " ").replace(/\s+/g, " ").trim());
    };
    rec.onerror = (event) => { if (event.error === "not-allowed" || event.error === "service-not-allowed") current = null; };
    // the browser stops on its own now and then; carry on where it left off
    rec.onend = () => { if (current === rec) { kept = `${kept} ${finals}`.trim(); setTimeout(() => current === rec && launch(), 100); } };
    current = rec;
    try { rec.start(); } catch { /* already started */ }
  };
  return { start() { stop(); kept = ""; launch(); }, stop };
}
