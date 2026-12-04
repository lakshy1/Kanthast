// The Doubt Explainer: a student tells Elena what they find hard, and she talks them through it out loud, step by
// step, writing the key ideas on a board beside her. Free plans get 1 a day, paid plans 2.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion as Motion } from "framer-motion";
import { FiArrowRight, FiCheckCircle, FiClock, FiMic, FiRotateCw } from "react-icons/fi";
import AgentOrb from "../practice/AgentOrb";
import VoiceRoom, { VoiceBarButtons } from "../practice/VoiceRoom";
import { SessionBar } from "../practice/PracticeKit";
import Modal from "../ui/Modal";
import useViva from "../../utils/useViva";
import useTranscript from "../../utils/useTranscript";
import { runExplain } from "../../utils/vivaFlow";
import { endExplain, getExplainHistory, getExplainQuota, getExplainSession, sendExplainTurn, startExplain } from "../../utils/explainApi";
import { getStoredUser } from "../../utils/schoolCatalogData";
import { isApp } from "../../native";
import "../../styles/explainer.css";

const EXAMPLES = ["refraction of light", "photosynthesis", "Ohm's law", "quadratic equations", "acids and bases"];
const firstName = () => String(getStoredUser()?.firstName || getStoredUser()?.name || "").trim().split(/\s+/)[0] || "there";
const still = () => 0;
/** A short name for the talk: what Elena titled her board, else the student's words without the full stop. */
const nameOf = (topic = "", board) => board?.title || topic.replace(/[.!?\s]+$/, "");

/** What Elena has written on the board so far. */
function Board({ board, label = "On the board" }) {
  if (!board?.title) return null;
  return (
    <Motion.figure key={board.title} className="xp-board" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
      <figcaption><small>{label}</small>{board.title}</figcaption>
      <ul>
        {board.lines.map((text, i) => <li key={`${i}-${text}`} style={{ "--i": i }}>{text}</li>)}
      </ul>
    </Motion.figure>
  );
}

function Conversation({ turns, studentName }) {
  return (
    <div className="xp-log">
      {turns.map((turn, i) => (
        <div key={i} className={`kp-bubble is-${turn.role === "tutor" ? "elena" : "student"}`}>
          <b>{turn.role === "tutor" ? "Elena" : studentName}</b>
          <p>{turn.text}</p>
        </div>
      ))}
    </div>
  );
}

export default function Explainer({ shell }) {
  const studentName = firstName();
  const [screen, setScreen] = useState("start"); // start | talk | done
  const [topic, setTopic] = useState("");
  const [quota, setQuota] = useState(null);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState(null);
  const [starting, setStarting] = useState(false);
  const [session, setSession] = useState(null); // { id, topic }
  const [recap, setRecap] = useState(null); // { topic, board, turns }
  const [review, setReview] = useState(null);

  const refresh = () => {
    getExplainQuota().then(setQuota).catch(() => {});
    getExplainHistory().then((data) => setHistory(data.sessions || [])).catch(() => {});
  };
  useEffect(refresh, []);

  const finish = ({ sessionId, log }) => {
    endExplain(sessionId).catch(() => {});
    setRecap({ topic: session?.topic, board: viva.extra?.board, turns: log.map((m) => ({ role: m.speaker === "elena" ? "tutor" : "student", text: m.text })) });
    setScreen("done");
    refresh();
  };
  const viva = useViva({ studentName, onFinished: finish, run: runExplain, submitAnswer: sendExplainTurn });
  const [transcript, toggleTranscript] = useTranscript(viva.noMic);

  const begin = async () => {
    const text = topic.trim();
    if (text.length < 3 || starting) return;
    // Sound and the microphone must be asked for in this tap, before anything is awaited.
    viva.prepare();
    setStarting(true);
    setError(null);
    try {
      const res = await startExplain(text);
      setSession({ id: res.sessionId, topic: res.topic });
      setQuota((q) => (q ? { ...q, left: res.left } : q));
      setTopic("");
      setScreen("talk");
      viva.begin({
        sessionId: res.sessionId,
        count: res.maxTurns,
        script: { ai: true, natural: res.natural, opening: res.opening.say, board: res.opening.board, chips: res.opening.chips, fillers: res.fillers, nudge: res.nudge, missed: res.missed, busy: res.busy },
      });
    } catch (err) {
      viva.stop();
      setError(err);
    } finally {
      setStarting(false);
    }
  };

  const leave = () => {
    const log = viva.log();
    viva.stop();
    finish({ sessionId: session.id, log });
  };

  const openPast = async (id) => {
    try {
      setReview((await getExplainSession(id)).session);
    } catch (err) {
      setError(err);
    }
  };

  if (screen === "talk" && session) {
    const listening = viva.phase === "listening_answer";
    const chips = viva.extra?.chips || [];
    const turns = viva.chat.filter((m) => m.speaker === "student").length;
    return (
      <div className="kp-session is-voice xp-session">
        <SessionBar subject={nameOf(session.topic, viva.extra?.board)} detail="Doubt Explainer with Elena" index={0} total={0} counter={turns ? `Turn ${turns}` : "Explainer"} onQuit={leave} quitText="Your conversation is saved. This explainer counts as used for today.">
          <VoiceBarButtons viva={viva} transcript={transcript} onTranscript={toggleTranscript} />
        </SessionBar>
        {viva.micProblem && <p className="kp-error" role="alert">{viva.micProblem}</p>}
        <div className="kp-stage">
          <VoiceRoom viva={viva} studentName={studentName} transcript={transcript} skipLabel="Explain differently">
            <Board board={viva.extra?.board} />
            {listening && chips.length > 0 && (
              <div className="xp-chips" aria-label="Things you could say">
                {chips.map((chip) => (
                  <button key={chip} type="button" onClick={() => viva.type(chip)}>{chip}</button>
                ))}
              </div>
            )}
          </VoiceRoom>
        </div>
      </div>
    );
  }

  const left = quota?.left ?? null;
  const outOfToday = left === 0;
  const plansLink = !isApp && !quota?.paid;

  return shell(
    <div className="xp">
      {screen === "done" && recap ? (
        <section className="card xp-done" aria-labelledby="xp-done-title">
          <header>
            <FiCheckCircle aria-hidden="true" />
            <div>
              <h2 id="xp-done-title">Nice work, {studentName}.</h2>
              <p>You talked through <b>{nameOf(recap.topic, recap.board)}</b>.{recap.board ? " Here is what to remember." : ""}</p>
            </div>
          </header>
          <Board board={recap.board} label="What to remember" />
          {recap.turns.length > 0 && (
            <details>
              <summary>Read the conversation</summary>
              <Conversation turns={recap.turns} studentName={studentName} />
            </details>
          )}
          <footer>
            <button type="button" className="kb-btn is-primary" onClick={() => setScreen("start")}><FiRotateCw aria-hidden="true" /> Explain another topic</button>
            <Link to="/doubts/ask" className="kb-btn">Ask AI a quick question</Link>
          </footer>
        </section>
      ) : (
        <section className="card xp-start" aria-labelledby="xp-title">
          <div className="xp-hero">
            <div className="xp-face" aria-hidden="true"><AgentOrb mode="idle" level={still} /></div>
            <div>
              <h2 id="xp-title">Stuck on a topic? <span>Talk it through with Elena.</span></h2>
              <p>Tell her what is confusing you. She explains it out loud, one step at a time, writes the key ideas on a board, and checks that you have got it.</p>
            </div>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); begin(); }}>
            <label htmlFor="xp-topic" className="sr-only">What are you finding hard?</label>
            <textarea
              id="xp-topic"
              rows={3}
              maxLength={500}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); begin(); } }}
              placeholder="Hi Elena, I'm finding refraction of light hard to understand…"
              disabled={outOfToday}
            />
            <div className="xp-examples" aria-label="Examples">
              {EXAMPLES.map((example) => (
                <button key={example} type="button" disabled={outOfToday} onClick={() => setTopic(`I'm having difficulty understanding ${example}.`)}>{example}</button>
              ))}
            </div>
            {error && (
              <p className="xp-error" role="alert">
                {error.message}
                {error.code === "explain_limit" && plansLink && <> <Link to="/subscription">See plans</Link></>}
              </p>
            )}
            <footer>
              <span className="xp-left">
                {left === null ? "" : outOfToday
                  ? `No explainers left today. ${quota.paid ? "Come back tomorrow." : "A plan gives you 2 a day."}`
                  : `${left} of ${quota.limit} ${quota.limit === 1 ? "explainer" : "explainers"} left today`}
                {outOfToday && plansLink && <> <Link to="/subscription">See plans</Link></>}
              </span>
              <button type="submit" className="kb-btn is-primary" disabled={starting || outOfToday || topic.trim().length < 3}>
                <FiMic aria-hidden="true" /> {starting ? "Elena is getting ready…" : "Start talking"}
              </button>
            </footer>
          </form>
        </section>
      )}

      <section className="card xp-past" aria-labelledby="xp-past-title">
        <h3 id="xp-past-title"><FiClock aria-hidden="true" /> Your explainers</h3>
        {history.length === 0 ? (
          <p className="xp-empty">Topics you talk through with Elena appear here, with what she wrote on the board.</p>
        ) : (
          <ul>
            {history.map((item) => (
              <li key={item._id}>
                <button type="button" onClick={() => openPast(item._id)}>
                  <b>{nameOf(item.topic, item.board)}</b>
                  <small>{new Date(item.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })} · {item.turns} {item.turns === 1 ? "turn" : "turns"}</small>
                  <FiArrowRight aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal open={Boolean(review)} onClose={() => setReview(null)} title={review ? nameOf(review.topic, review.board) : ""} description="What Elena wrote on the board, and the conversation.">
        {review && (
          <div className="xp-review">
            <Board board={review.board} label="What to remember" />
            <Conversation turns={review.conversation || []} studentName={studentName} />
          </div>
        )}
      </Modal>
    </div>
  );
}
