// controllers/Explain.js — Doubt Explainer: Elena talks a student through a topic they find hard
import mongoose from "mongoose";
import { aiConfigured } from "../services/aiJson.js";
import { getExplainQuota, isPaid, releaseExplainer, reserveExplainer } from "../services/doubtQuota.js";
import { repeatsEarlier, steadyBoard, tutorTurn } from "../services/explainAi.js";
import { groqConfigured, groqHear } from "../services/groqVoice.js";
import { warmSpeech } from "../services/speechStore.js";
import { MAX_AUDIO_CHARS, line, lines, speechReady } from "../services/vivaAi.js";
import ExplainSession from "../models/ExplainSession.js";

const MAX_TURNS = 20; // student turns in one session
const ENDED = "This explainer has ended.";
const MISSED = "Sorry, I didn't catch that. Could you say it again?";
const BUSY = "Sorry, I lost my train of thought there. Could you say that again?";

const fail = (res, status, message, extra = {}) =>
  res.status(status).json({ success: false, message, ...extra });

const firstNameOf = (user) => String(user?.firstName || "").trim().split(/\s+/)[0] || "there";
const studentTurns = (session) => session.turns.filter((t) => t.role === "student").length;
// a malformed id is just "not found", not a server error
const findOwn = (req) =>
  mongoose.isValidObjectId(req.params.id) ? ExplainSession.findOne({ _id: req.params.id, userId: req.user._id }) : null;

const summary = (s) => ({ _id: s._id, topic: s.topic, status: s.status, turns: studentTurns(s), board: s.board || null, createdAt: s.createdAt });

export const getQuota = async (req, res) => {
  try {
    const { limit, used, left, paid } = await getExplainQuota(req.user);
    res.json({ success: true, limit, used, left, paid });
  } catch (error) {
    console.error("Explainer quota failed:", error.message);
    fail(res, 500, "Could not load your explainers");
  }
};

export const startSession = async (req, res) => {
  const userId = req.user._id;
  const topic = String(req.body?.topic || "").trim();
  if (!aiConfigured()) return fail(res, 503, "The explainer is not available right now.", { code: "no_ai" });
  if (topic.length < 3 || topic.length > 500) return fail(res, 400, "Tell Elena the topic in 3 to 500 characters");

  try {
    const spot = await reserveExplainer(req.user);
    if (!spot.ok) {
      const message = isPaid(req.user)
        ? `You have used today's ${spot.limit} explainers. Come back tomorrow.`
        : "You have used today's free explainer. A plan gives you 2 a day.";
      return fail(res, 429, message, { code: "explain_limit" });
    }

    const session = await ExplainSession.create({ userId, topic, schoolClass: req.user.schoolClass || "" });
    let opening = null;
    try {
      opening = await tutorTurn({ topic, history: [], studentName: firstNameOf(req.user), schoolClass: req.user.schoolClass, text: topic, turn: 0, maxTurns: MAX_TURNS });
    } catch (error) {
      console.error("Explainer start failed:", error.message);
    }
    if (!opening || !opening.reply) {
      // nothing was taught, so the day's explainer is given back
      await releaseExplainer(userId, spot.day);
      await ExplainSession.deleteOne({ _id: session._id });
      return fail(res, 502, "Elena could not start just now. Your explainer was not used. Please try again.", { code: "explain_busy" });
    }

    session.turns.push({ role: "student", text: topic }, { role: "tutor", text: opening.reply });
    if (opening.board) session.board = opening.board;
    await session.save();

    const say = lines(userId, opening.reply);
    warmSpeech(req.user, say);
    const { left } = await getExplainQuota(req.user);
    res.json({
      success: true,
      sessionId: session._id,
      topic,
      maxTurns: MAX_TURNS,
      // Elena's own voice for the whole talk, or the device's for the whole talk: never a switch half way
      natural: speechReady(),
      opening: { say, board: opening.board, chips: opening.chips },
      fillers: ["Okay.", "Right.", "I see."].map((t) => line(userId, t, true)),
      nudge: line(userId, "Take your time. Say whatever you're thinking, or ask me anything.", true),
      missed: line(userId, MISSED, true),
      busy: line(userId, BUSY, true),
      left,
    });
  } catch (error) {
    console.error("Explainer start error:", error.message);
    fail(res, 500, "Could not start the explainer");
  }
};

export const takeTurn = async (req, res) => {
  const userId = req.user._id;
  const { text = "", audio } = req.body || {};
  const typed = String(text || "").trim().slice(0, 4000);
  const sound = audio?.data;

  if (audio && (audio.mimeType !== "audio/wav" || typeof sound !== "string" || !sound.startsWith("UklGR") || sound.length > MAX_AUDIO_CHARS)) {
    return fail(res, 400, "The recording must be a WAV of at most about a minute");
  }
  if (!typed && !sound) return fail(res, 400, "Say or type something for Elena");

  try {
    const session = await findOwn(req);
    if (!session) return fail(res, 404, "Explainer not found");
    if (session.status !== "active") return fail(res, 409, ENDED);
    const spoken = studentTurns(session);
    if (spoken >= MAX_TURNS) return fail(res, 409, ENDED);

    // What the student said: Whisper's words for a recording, else what they typed. Whisper hears only this
    // message, so the tutor can never mistake an earlier line of the talk for the new one.
    let words = typed;
    let heardByWhisper = false;
    if (sound && groqConfigured()) {
      try {
        words = await groqHear(sound, `${session.topic}. ${session.turns.at(-1)?.text || ""}`.slice(0, 500));
        heardByWhisper = true;
      } catch (error) {
        console.error("Explainer transcription failed:", error.message);
      }
    }
    if (heardByWhisper && !words) {
      return res.json({ success: true, intent: "unclear", transcript: "", say: [line(userId, MISSED, true)], board: null, chips: [], done: false });
    }

    const ask = (again = false, notYet = false, timeoutMs) => tutorTurn({
      topic: session.topic, history: session.turns, studentName: firstNameOf(req.user), schoolClass: session.schoolClass,
      audio: heardByWhisper ? undefined : sound, text: words, turn: spoken + 1, maxTurns: MAX_TURNS, again, notYet, timeoutMs,
    });
    // A second try only improves a reply that is already good enough, so it gets a short budget and, if it fails,
    // the first reply stands: the student must never lose a good answer to a retry.
    const better = (again, notYet) => ask(again, notYet, 6_000).catch((error) => { console.warn("Explainer retry failed:", error.message); return null; });
    let result;
    try {
      result = await ask();
      // the same reply twice sounds broken; ask once more for fresh words
      if (repeatsEarlier(result.reply, session.turns)) result = (await better(true, false)) || result;
      // "I get it" is not proof: the first time Elena would finish, she asks one check question instead (the model
      // judges the answer next turn), unless the student asked to stop or time is nearly up
      if (result.done && result.intent === "talk" && !session.checkAsked && spoken + 1 < MAX_TURNS - 2) {
        const check = await better(false, true);
        if (check) { result = check; session.checkAsked = true; }
      }
    } catch (error) {
      console.error("Explainer turn failed:", error.message);
      // with the words known, the hearing was fine: Elena says she lost her thread instead of blaming the microphone
      return sound && !heardByWhisper
        ? fail(res, 502, "Elena could not hear that clearly. Please say it again, or type it.", { code: "voice_unclear" })
        : fail(res, 502, "Elena lost her train of thought. Please say that again.", { code: "explain_busy" });
    }

    const { intent, transcript, reply, chips } = result;
    const board = steadyBoard(result.board, session.board);
    // a turn Elena could not make out is not part of the lesson
    if (intent === "unclear") {
      return res.json({ success: true, intent, transcript, say: lines(userId, reply || MISSED, !reply), board: null, chips: [], done: false });
    }

    session.turns.push({ role: "student", text: transcript }, { role: "tutor", text: reply || "Okay." });
    if (board) session.board = board;
    const done = result.done || intent === "stop" || spoken + 1 >= MAX_TURNS;
    if (done) { session.status = "done"; session.endedAt = new Date(); }
    await session.save();

    const say = lines(userId, reply || "Okay.");
    warmSpeech(req.user, say);
    res.json({ success: true, intent, transcript, say, board, chips: done ? [] : chips, done });
  } catch (error) {
    console.error("Explainer turn error:", error.message);
    fail(res, 500, "Could not continue the explainer");
  }
};

export const endSession = async (req, res) => {
  try {
    const session = await findOwn(req);
    if (!session) return fail(res, 404, "Explainer not found");
    if (session.status !== "done") session.status = "done";
    session.endedAt ||= new Date();
    await session.save();
    res.json({ success: true });
  } catch (error) {
    console.error("Explainer end error:", error.message);
    fail(res, 500, "Could not end the explainer");
  }
};

export const getHistory = async (req, res) => {
  try {
    const sessions = await ExplainSession.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(20);
    res.json({ success: true, sessions: sessions.map(summary) });
  } catch (error) {
    console.error("Explainer history error:", error.message);
    fail(res, 500, "Could not load your explainers");
  }
};

export const getSession = async (req, res) => {
  try {
    const session = await findOwn(req);
    if (!session) return fail(res, 404, "Explainer not found");
    // the whole conversation, so a past explainer can be read again
    res.json({ success: true, session: { ...summary(session), conversation: session.turns.map(({ role, text, at }) => ({ role, text, at })) } });
  } catch (error) {
    console.error("Explainer load error:", error.message);
    fail(res, 500, "Could not load the explainer");
  }
};
