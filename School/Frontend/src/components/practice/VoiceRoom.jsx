// The room where a student talks with Elena: her orb, what is happening, the controls, and the conversation
// panel, which stays hidden until the student asks for it. Voice Practice and the Doubt Explainer share it;
// `children` is what sits under the orb (a question, or the explainer's board).
import { useEffect, useRef, useState } from "react";
import { motion as Motion } from "framer-motion";
import { FiCheck, FiMessageSquare, FiMic, FiMicOff, FiPlay, FiRotateCw, FiSend, FiVolume2, FiVolumeX } from "react-icons/fi";
import AgentOrb from "./AgentOrb";

/** The two buttons every voice session has in its top bar: Elena's voice, and the transcript. */
export function VoiceBarButtons({ viva, transcript, onTranscript }) {
  return (
    <>
      <button type="button" className="kb-btn is-small" aria-pressed={viva.muted} onClick={viva.toggleVoice} title={viva.muted ? "Let Elena speak" : "Read silently"}>
        {viva.muted ? <FiVolumeX aria-hidden="true" /> : <FiVolume2 aria-hidden="true" />}
        <span className="hidden sm:inline">{viva.muted ? "Voice off" : "Voice on"}</span>
      </button>
      <button type="button" className="kb-btn is-small" aria-pressed={transcript} aria-controls="viva-transcript" onClick={onTranscript} title={transcript ? "Hide the conversation" : "Show the conversation and type answers"}>
        <FiMessageSquare aria-hidden="true" />
        <span className="hidden sm:inline">Transcript</span>
      </button>
    </>
  );
}

export default function VoiceRoom({ viva, studentName, transcript, skipLabel = "I don’t know", children }) {
  const [typed, setTyped] = useState("");
  const feedRef = useRef(null);
  useEffect(() => {
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight, behavior: "smooth" });
  }, [viva.chat, viva.caption, transcript]);

  const speaking = viva.phase === "elena_speaking" || viva.phase === "closing";
  const listening = viva.phase === "listening_answer";
  const holding = viva.phase === "holding";
  const hearing = listening && !viva.micOff && !viva.noMic;
  const canType = listening || holding;
  const [title, hint] = {
    elena_speaking: ["Elena is speaking", "Tap Elena to skip ahead"],
    listening_answer: viva.noMic ? ["Your turn", "Type your answer below"] : viva.micOff ? ["Microphone off", transcript ? "Turn it on, or type your answer" : "Turn it on, or open the transcript to type"] : ["Your turn", "Speak naturally. Elena waits until you finish."],
    evaluating: ["Thinking…", "Elena is thinking about what you said"],
    holding: ["Paused", viva.holding || "Tap Elena when you are ready"],
    closing: ["Wrapping up", "Saving your session"],
  }[viva.phase] || ["", ""];

  return (
    <div className={`viva-split-grid${transcript ? "" : " is-solo"}`}>
      <section className="viva-voice-stage kp-voice" data-phase={viva.phase} aria-label="Voice stage">
        <button
          type="button"
          className="agent-orb"
          onClick={speaking ? viva.skipSpeech : listening ? viva.done : holding ? viva.ready : undefined}
          aria-label={speaking ? "Skip ahead" : listening ? "I have finished answering" : holding ? "I am ready" : "Elena is thinking"}
        >
          <AgentOrb mode={speaking && !viva.muted ? "speaking" : hearing ? "listening" : viva.phase === "evaluating" ? "thinking" : "idle"} level={viva.level} />
        </button>

        <div role="status">
          <b>{title}</b>
          <small>{hint}</small>
        </div>

        {children}

        <div className="kp-voice-tools">
          <button type="button" className="kb-btn is-small" onClick={viva.toggleMic} aria-pressed={viva.micOff} disabled={viva.noMic}>
            {viva.micOff ? <FiMicOff aria-hidden="true" /> : <FiMic aria-hidden="true" />} {viva.micOff ? "Mic off" : "Mic on"}
          </button>
          <button type="button" className="kb-btn is-small" onClick={viva.repeat} disabled={!listening}><FiRotateCw aria-hidden="true" /> Repeat</button>
          <button type="button" className="kb-btn is-small" onClick={viva.skipQuestion} disabled={!listening}>{skipLabel}</button>
          {holding
            ? <button type="button" className="kb-btn is-primary is-small" onClick={viva.ready}><FiPlay aria-hidden="true" /> I’m ready</button>
            : <button type="button" className="kb-btn is-primary is-small" onClick={viva.done} disabled={!hearing}><FiCheck aria-hidden="true" /> Done speaking</button>}
        </div>
      </section>

      {transcript && (
        <Motion.section id="viva-transcript" className="viva-chat-panel" aria-label="Conversation" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}>
          <h2 className="kp-chat-title"><FiMessageSquare aria-hidden="true" /> Conversation</h2>
          <div ref={feedRef} className="flashcard-scroll-body kp-chat" aria-live="polite">
            {viva.chat.map((message, n) => (
              <Motion.div key={n} className={`kp-bubble is-${message.speaker}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
                <b>{message.speaker === "elena" ? "Elena" : studentName}{typeof message.score === "number" && <em className={`kp-score is-${message.score >= 70 ? "good" : message.score >= 40 ? "fair" : "low"}`}>{message.score}%</em>}</b>
                <p>{message.text}</p>
              </Motion.div>
            ))}
            {listening && viva.caption && (
              <div className="kp-bubble is-student is-live" aria-hidden="true"><b>{studentName}</b><p>{viva.caption}</p></div>
            )}
          </div>
          <form
            className="kp-type"
            onSubmit={(e) => {
              e.preventDefault();
              if (!typed.trim()) return;
              viva.type(typed);
              setTyped("");
            }}
          >
            <input type="text" value={typed} onChange={(e) => setTyped(e.target.value)} disabled={!canType} placeholder={canType ? "Or type your answer…" : "Wait for your turn…"} aria-label="Type your answer" />
            <button type="submit" disabled={!canType || !typed.trim()} aria-label="Send typed answer"><FiSend aria-hidden="true" /></button>
          </form>
        </Motion.section>
      )}
    </div>
  );
}
