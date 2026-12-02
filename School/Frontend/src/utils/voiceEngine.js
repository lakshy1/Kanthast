// The browser half of Voice Practice: Elena's voice, the microphone, and the device's own speech tools.
import { RATE, createEndpointer, downsample, encodeWav, toBase64 } from "./voiceCore";

const AudioCtx = () => window.AudioContext || window.webkitAudioContext;
export const Recognition = () => window.SpeechRecognition || window.webkitSpeechRecognition;
export const canRecord = () => Boolean(navigator.mediaDevices?.getUserMedia && AudioCtx());
/** Phones cannot run the device's captions and a recording at once. */
/** Phones suspend audio after a call, a lock or a trip to another app; wake it again so a turn never hangs. */
function keepAwake(ctx) {
  const wake = () => { if (ctx.state !== "running" && ctx.state !== "closed") ctx.resume().catch(() => {}); };
  ctx.addEventListener?.("statechange", wake);
  document.addEventListener("visibilitychange", wake);
  return () => { ctx.removeEventListener?.("statechange", wake); document.removeEventListener("visibilitychange", wake); };
}
export const isPhone = () => navigator.userAgentData?.mobile ?? /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

// ── Speaking ────────────────────────────────────────────────────────────

/** The most natural English voice the device has, preferring Indian English. */
export function deviceVoice() {
  const rank = (v) => (/natural|neural|online/i.test(v.name) ? 40 : 0) + (v.lang?.replace("_", "-") === "en-IN" ? 30 : v.lang?.startsWith("en") ? 10 : -100)
    + (/neerja|veena|heera|google uk english female|samantha|sonia|aria|jenny|female/i.test(v.name) ? 20 : 0) + (/google/i.test(v.name) ? 5 : 0);
  return [...(window.speechSynthesis?.getVoices() || [])].filter((v) => v.lang?.startsWith("en")).sort((a, b) => rank(b) - rank(a))[0] || null;
}

/**
 * Plays Elena's lines. With `fetchSpeech` (the server's natural voice) each line is fetched ahead and played
 * from memory. One session keeps one voice: a line that fails is tried again, and only if it fails twice does
 * the device read the rest of the session. Create it inside a tap, so phones allow sound.
 */
export function createSpeaker({ fetchSpeech, natural }) {
  const Ctx = AudioCtx();
  const ctx = Ctx ? new Ctx() : null;
  ctx?.resume?.().catch(() => {});
  const sleepless = ctx ? keepAwake(ctx) : null;
  let skipWait = null; // ends the wait for a line that is still loading
  window.speechSynthesis?.getVoices();
  // iOS lets the device voice speak later only if it first spoke inside this tap
  if (window.SpeechSynthesisUtterance) window.speechSynthesis?.speak(new SpeechSynthesisUtterance(""));
  const cache = new Map();
  let useServer = Boolean(natural && ctx);
  let muted = false;
  let turn = 0;
  let halt = null; // ends whatever is playing now
  let playing = null; // "voice" | "device" | null, for level()
  let voice = null; // the device voice, picked once so it never changes mid-session
  const analyser = ctx?.createAnalyser();
  analyser?.connect(ctx.destination);
  const samples = analyser ? new Float32Array(analyser.fftSize) : null;
  // the device's voice list often arrives late; wait briefly so the first line uses the same voice as the rest
  const voicesReady = new Promise((done) => {
    const synth = window.speechSynthesis;
    if (!synth || synth.getVoices().length) { done(); return; }
    synth.addEventListener?.("voiceschanged", done, { once: true });
    setTimeout(done, 1200);
  });

  const load = (line) => {
    if (!useServer) return Promise.resolve(null);
    if (!cache.has(line.key)) {
      cache.set(line.key, fetchSpeech(line)
        .then((base64) => ctx.decodeAudioData(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)).buffer))
        .catch((error) => {
          cache.delete(line.key);
          // not set up, or today's natural voice is used up: the device reads the rest of the session
          if (error.code === "no_voice" || error.code === "voice_limit") useServer = false;
          return null;
        }));
    }
    return cache.get(line.key);
  };

  const until = (start) => new Promise((done) => {
    let over = false;
    const finish = () => { if (!over) { over = true; halt = null; playing = null; done(); } };
    halt = start(finish) || finish;
  });
  const playBuffer = (buffer) => until((done) => {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(analyser);
    // if the device swallows the end of a clip, the conversation still moves on
    const safety = setTimeout(done, buffer.duration * 1000 + 1500);
    source.onended = () => { clearTimeout(safety); done(); };
    source.start();
    playing = "voice";
    return () => { clearTimeout(safety); try { source.stop(); } catch { /* already ended */ } done(); };
  });
  const readAloud = (text) => until((done) => {
    const synth = window.speechSynthesis;
    // some browsers never report the end of a line; cancel it so it cannot run under the next one
    const safety = setTimeout(() => { synth?.cancel(); done(); }, 2500 + text.length * 90);
    if (!synth) { clearTimeout(safety); const t = setTimeout(done, Math.min(3000, 600 + text.length * 30)); return () => { clearTimeout(t); done(); }; }
    const utterance = new SpeechSynthesisUtterance(text);
    voice ||= deviceVoice();
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang || "en-IN";
    utterance.rate = 1.02;
    utterance.onend = utterance.onerror = () => { clearTimeout(safety); done(); };
    window.__elenaUtterance = utterance; // kept, or Chrome may drop it before it ends
    synth.speak(utterance);
    playing = "device";
    return () => { clearTimeout(safety); synth.cancel(); done(); };
  });
  const quiet = (ms) => until((done) => { const t = setTimeout(done, ms); return () => { clearTimeout(t); done(); }; });

  const stop = () => { turn += 1; halt?.(); skipWait?.(); window.speechSynthesis?.cancel(); };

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
      const skipped = new Promise((done) => { skipWait = () => done(null); });
      const fetchLine = (line) => Promise.race([load(line), skipped]);
      for (let i = 0; i < lines.length && mine === turn; i += 1) {
        if (muted) { await quiet(Math.min(2600, 700 + lines[i].text.length * 28)); continue; }
        lines.slice(i + 1, i + 3).forEach(load);
        // Wait for Elena's own voice rather than fill a gap with another one; a failed line is asked for once more.
        const buffer = (await fetchLine(lines[i])) || (await fetchLine(lines[i]));
        if (mine !== turn) return;
        if (buffer) await playBuffer(buffer);
        else {
          useServer = false;
          await voicesReady;
          if (mine !== turn) return;
          await readAloud(lines[i].text);
        }
      }
    },
    /** How loud Elena is right now, 0 to 1, for the animation. */
    level() {
      if (playing === "voice") {
        analyser.getFloatTimeDomainData(samples);
        let sum = 0;
        for (let i = 0; i < samples.length; i += 1) sum += samples[i] * samples[i];
        return Math.min(1, Math.sqrt(sum / samples.length) * 5);
      }
      // shortcut: the device voice cannot be measured, so a speech-like rhythm stands in; fine while it is only the fallback
      if (playing === "device") { const t = performance.now() / 1000; return 0.3 + 0.4 * Math.abs(Math.sin(t * 7.3) * Math.sin(t * 2.9 + 1)); }
      return 0;
    },
    /** Cuts Elena off; the conversation carries straight on. */
    stop,
    mute(value) { muted = value; if (value) halt?.(); },
    /** The speaker's audio context, shared with the microphone: phones route sound best with just one. */
    ctx,
    close() { stop(); sleepless?.(); ctx?.close?.().catch(() => {}); },
  };
}

// ── Listening ───────────────────────────────────────────────────────────

/**
 * One open microphone for the whole session, so there is no start-up gap before each answer. Pass the speaker's
 * audio context to share it (the speaker owns it then); otherwise the microphone opens its own.
 */
export async function openMic(shared = null) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
  const own = !shared || shared.state === "closed";
  let ctx, source, node;
  try {
    const Ctx = AudioCtx();
    ctx = own ? new Ctx() : shared;
    await ctx.resume().catch(() => {});
    source = ctx.createMediaStreamSource(stream);
    // shortcut: ScriptProcessor is old but runs everywhere under this page's script policy; move to an AudioWorklet file if browsers drop it
    node = ctx.createScriptProcessor(2048, 1, 1);
  } catch (error) {
    // never leave the microphone on when the audio around it failed
    stream.getTracks().forEach((track) => track.stop());
    if (own) ctx?.close().catch(() => {});
    throw error;
  }
  const sleepless = own ? keepAwake(ctx) : () => {};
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
      // the room still rings with Elena's last word for a moment; that is not the student
      const deaf = performance.now() + 300;
      const end = (value) => { sink = null; onLevel?.(0); settle(value); };
      const answer = () => end(endpointer.started ? { audio: toBase64(encodeWav(chunks)) } : { silent: true });
      sink = (data) => {
        if (performance.now() < deaf) return;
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
      sleepless();
      node.disconnect();
      source.disconnect();
      stream.getTracks().forEach((track) => track.stop());
      if (own) ctx.close().catch(() => {});
    },
  };
}

/** The device's live captions. `onText` gets everything heard since `start`. Returns null where unsupported. */
export function createCaptions(onText) {
  const Kind = Recognition();
  if (!Kind) return null;
  let current = null;
  let kept = "";
  let failures = 0;
  const stop = () => { const rec = current; current = null; try { rec?.stop(); } catch { /* not running */ } };
  const launch = () => {
    const rec = new Kind();
    rec.lang = "en-IN";
    rec.continuous = true;
    rec.interimResults = true;
    let finals = "";
    rec.onresult = (event) => {
      failures = 0;
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        if (event.results[i].isFinal) finals += `${event.results[i][0].transcript} `;
        else interim += event.results[i][0].transcript;
      }
      onText(`${kept} ${finals} ${interim}`.replace(/\b(a{2,}|u+h+|u+m+|e+r+m|h+m+)\b/gi, " ").replace(/\s+/g, " ").trim());
    };
    rec.onerror = (event) => {
      // blocked, or failing again and again (offline, no microphone): stop instead of restarting forever
      if (event.error === "not-allowed" || event.error === "service-not-allowed" || (event.error !== "no-speech" && event.error !== "aborted" && ++failures >= 3)) current = null;
    };
    // the browser stops on its own now and then; carry on where it left off
    rec.onend = () => { if (current === rec) { kept = `${kept} ${finals}`.trim(); setTimeout(() => current === rec && launch(), 100); } };
    current = rec;
    try { rec.start(); } catch { /* already started */ }
  };
  return { start() { stop(); kept = ""; failures = 0; launch(); }, stop };
}
