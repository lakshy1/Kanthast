// Wires the conversation (vivaFlow) to the screen, the microphone and the server.
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchVivaSpeech, submitVivaAnswer } from "./practiceApi";
import { runViva } from "./vivaFlow";
import { canRecord, createCaptions, createSpeaker, isPhone, openMic } from "./voiceEngine";
import { haptic } from "../native";

const SILENT_BARS = [6, 8, 10, 8, 10, 8, 6, 8];

export default function useViva({ studentName, onFinished }) {
  const [phase, setPhase] = useState("elena_speaking"); // elena_speaking | listening_answer | evaluating | holding | closing
  const [index, setIndex] = useState(0);
  const [chat, setChat] = useState([]);
  const [caption, setCaption] = useState("");
  const [levels, setLevels] = useState(SILENT_BARS);
  const [muted, setMuted] = useState(false);
  const [micOff, setMicOff] = useState(false);
  const [micProblem, setMicProblem] = useState("");
  const [noMic, setNoMic] = useState(false);
  const [holding, setHolding] = useState("");
  const run = useRef(null); // the running session
  const finished = useRef(onFinished);
  useEffect(() => { finished.current = onFinished; });

  const stop = useCallback(() => {
    const now = run.current;
    if (!now) return;
    run.current = null;
    now.answer?.(null);
    now.release?.();
    now.captions?.stop();
    now.speaker.close();
    now.micReady.then((mic) => mic?.close());
  }, []);
  useEffect(() => stop, [stop]);

  /** Call straight from the Start tap, before waiting on anything, so phones allow sound and the microphone. */
  const prepare = useCallback(() => {
    stop();
    const session = { log: [], muted: false, micOff: false };
    session.speaker = createSpeaker({ fetchSpeech: fetchVivaSpeech, natural: true });
    session.micReady = canRecord()
      ? openMic().catch(() => { setNoMic(true); setMicProblem("The microphone is blocked. Allow it in your browser, or type your answers."); return null; })
      : Promise.resolve(null);
    run.current = session;
    setChat([]); setCaption(""); setIndex(0); setMicProblem(""); setNoMic(false); setHolding(""); setMuted(false); setMicOff(false); setPhase("elena_speaking");
    return session;
  }, [stop]);

  const begin = useCallback(async ({ sessionId, script, count }) => {
    const session = run.current;
    if (!session) return;
    const alive = () => run.current === session;
    // The server hears the audio when it can; otherwise the device's captions are what gets marked.
    let serverHears = script.ai;
    const push = (speaker, text, kind, score = null) => {
      if (!text || !alive()) return;
      session.log = [...session.log, { speaker, text, kind, score, timestamp: new Date().toISOString() }];
      setChat(session.log);
    };
    // The server voice is used only if the server says it is set up.
    if (script.ai) session.speaker.prepare([script.greeting, ...script.questions.flat(), ...script.fillers]);
    else session.speaker.useDevice();
    const mic = await session.micReady;
    if (!alive()) return;
    let heardText = "";
    let quietTimer = null;
    session.captions = createCaptions((text) => {
      heardText = text;
      setCaption(text);
      session.onCaption?.(text);
    });
    if (!session.captions && !(serverHears && mic)) setMicProblem((was) => was || "This browser cannot turn speech into text here. Type your answers.");

    const listen = () => new Promise((resolve) => {
      let recording = null;
      const settle = (value) => {
        if (session.answer !== settle) return;
        session.answer = null;
        session.onCaption = null;
        session.finish = null;
        session.startMic = null;
        clearTimeout(quietTimer);
        recording?.cancel();
        session.captions?.stop();
        setLevels(SILENT_BARS);
        resolve(value);
      };
      session.answer = settle;
      heardText = "";
      setCaption("");

      session.startMic = () => {
        recording?.cancel();
        recording = null;
        session.captions?.stop();
        clearTimeout(quietTimer);
        if (session.micOff) return;
        if (serverHears && mic) {
          if (!isPhone()) session.captions?.start();
          recording = mic.listen({
            onLevel: (rms) => setLevels(SILENT_BARS.map((base, i) => (rms ? Math.min(34, Math.round(6 + rms * 220 * (0.55 + ((i * 7) % 5) / 8))) : base))),
            onStart: () => haptic("light"),
          });
          const mine = recording;
          session.finish = () => mine.finish();
          mine.done.then((result) => {
            if (!result || recording !== mine) return;
            recording = null;
            settle(result.silent ? { silent: true } : { audio: result.audio, text: heardText, mode: "voice" });
          });
        } else if (session.captions) {
          // device captions only: the answer ends after a pause in the words
          session.captions.start();
          session.finish = () => settle(heardText ? { text: heardText, mode: "voice" } : { silent: true });
          const arm = (ms) => { clearTimeout(quietTimer); quietTimer = setTimeout(session.finish, ms); };
          session.onCaption = (text) => text && arm(text.split(" ").length < 6 ? 2000 : 1300);
          arm(9000);
        }
      };
      // with the microphone blocked there is nothing to hear: wait for typing
      if (mic || !canRecord()) session.startMic();
    });

    const submit = async (questionIndex, heard, attempt) => {
      const send = () => submitVivaAnswer(sessionId, {
        questionIndex,
        transcript: heard.text,
        audio: serverHears && heard.audio ? { data: heard.audio, mimeType: "audio/wav" } : undefined,
        inputMode: heard.mode,
        attempt,
      });
      try {
        return await send();
      } catch (error) {
        if (error.code !== "ai_daily_limit") throw error;
        serverHears = false;
        setMicProblem(error.message);
        if (!heard.text) throw error;
        return send();
      }
    };

    const ui = {
      elena: (text, kind, score) => push("elena", text, kind, score),
      student: (text) => { setCaption(""); push("student", text, "answer"); },
      phase: (next) => alive() && setPhase(next),
      question: (n) => alive() && setIndex(n),
      hold: (why) => new Promise((resolve) => {
        if (!alive()) { resolve(); return; }
        setPhase("holding");
        setHolding(why === "quiet" ? "" : why);
        session.release = () => { session.release = null; setHolding(""); resolve(); };
      }),
    };

    let outcome = "stopped";
    try {
      outcome = await runViva({
        script,
        count,
        say: (lines) => session.speaker.say(lines),
        listen: async () => {
          // typing while Elena holds counts as the next answer
          if (session.typedAhead) { const text = session.typedAhead; session.typedAhead = ""; return { text, mode: "text" }; }
          return listen();
        },
        submit,
        ui,
        alive,
      });
    } finally {
      if (alive()) {
        const log = session.log;
        stop();
        finished.current?.({ outcome, sessionId, log, studentName });
      }
    }
  }, [stop, studentName]);

  const controls = {
    /** Cut Elena short. */
    skipSpeech: () => run.current?.speaker.stop(),
    repeat: () => run.current?.answer?.({ command: "repeat" }),
    skipQuestion: () => run.current?.answer?.({ command: "skip" }),
    done: () => run.current?.finish?.(),
    ready: () => run.current?.release?.(),
    type: (text) => {
      const session = run.current;
      if (!session || !text.trim()) return;
      if (session.answer) session.answer({ text: text.trim(), mode: "text" });
      else if (session.release) { session.typedAhead = text.trim(); session.release(); }
    },
    toggleVoice: () => {
      const session = run.current;
      if (!session) return;
      session.muted = !session.muted;
      session.speaker.mute(session.muted);
      setMuted(session.muted);
    },
    toggleMic: () => {
      const session = run.current;
      if (!session) return;
      session.micOff = !session.micOff;
      session.micReady.then((mic) => mic?.setMuted(session.micOff));
      setMicOff(session.micOff);
      session.startMic?.();
    },
  };

  return { phase, index, chat, caption, levels, muted, micOff, micProblem, noMic, holding, prepare, begin, stop, log: () => run.current?.log || [], ...controls };
}
