// controllers/Explain.js — Doubt Explainer: Elena talks a student through a topic they find hard
import mongoose from "mongoose";
import { aiConfigured } from "../services/aiJson.js";
import { getExplainQuota, isPaid, releaseExplainer, reserveExplainer } from "../services/doubtQuota.js";
import { tutorTurn } from "../services/explainAi.js";
import { warmSpeech } from "../services/speechStore.js";
import { MAX_AUDIO_CHARS, line, lines } from "../services/vivaAi.js";
import ExplainSession from "../models/ExplainSession.js";

const MAX_TURNS = 20; // student turns in one session
const ENDED = "This explainer has ended.";
const MISSED = "Sorry, I didn't catch that. Could you say it again?";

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
      opening: { say, board: opening.board, chips: opening.chips },
      fillers: ["Hmm, let me think.", "Okay.", "Right, one moment."].map((t) => line(userId, t, true)),
      nudge: line(userId, "Take your time. Say whatever you're thinking, or ask me anything.", true),
      missed: line(userId, MISSED, true),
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

    let result;
    try {
      result = await tutorTurn({
        topic: session.topic, history: session.turns, studentName: firstNameOf(req.user), schoolClass: session.schoolClass,
        audio: sound, text: typed, turn: spoken + 1, maxTurns: MAX_TURNS,
      });
    } catch (error) {
      console.error("Explainer turn failed:", error.message);
      return sound
        ? fail(res, 502, "Elena could not hear that clearly. Please say it again, or type it.", { code: "voice_unclear" })
        : fail(res, 502, "Elena could not answer just now. Please try again.", { code: "explain_busy" });
    }

    const { intent, transcript, reply, board, chips } = result;
    // a turn Elena could not make out is not part of the lesson
    if (intent === "unclear") {
      return res.json({ success: true, intent, transcript, say: lines(userId, reply || MISSED), board: null, chips: [], done: false });
    }

    session.turns.push({ role: "student", text: transcript }, { role: "tutor", text: reply || "Okay." });
    if (board) session.board = board;
    const done = result.done || intent === "stop" || spoken + 1 >= MAX_TURNS;
    if (done) { session.status = "done"; session.endedAt = new Date(); }
    await session.save();

    const say = lines(userId, reply || "Okay.");
    warmSpeech(req.user, say);
    res.json({ success: true, intent, transcript, say, board, chips, done });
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
