// controllers/Viva.js — Viva Coach Oral Exam Simulator & Rubric/AI Evaluator
import { refundFailedAi, reserveAi } from "../services/doubtQuota.js";
import { awaitDoubtIndexes } from "../services/doubtIndexes.js";
import { aiConfigured } from "../services/aiJson.js";
import { groqConfigured, groqHear } from "../services/groqVoice.js";
import { MAX_AUDIO_CHARS, hearAnswer, hintFor, isOurLine, line, lines, oneQuestion, quickIntent, speechReady, teachFrom, withoutQuestions } from "../services/vivaAi.js";
import { voiceFor, warmSpeech } from "../services/speechStore.js";
import VivaQuestion from "../models/VivaQuestion.js";
import VivaSession from "../models/VivaSession.js";
import { CLASS_10_VIVA_QUESTIONS } from "../data/class10VivaSeed.js";

// A 500 never carries the raw error text (database and library messages are for the log, not the student).
const fail = (res, status, message, extra = {}) => {
  if (status === 500) {
    console.error("[practice]", message);
    message = "Something went wrong. Please try again.";
  }
  return res.status(status).json({ success: false, message, ...extra });
};

function computeRating(score) {
  if (score >= 90) return { rating: 5, ratingLabel: "Outstanding" };
  if (score >= 75) return { rating: 4, ratingLabel: "Strong" };
  if (score >= 60) return { rating: 3, ratingLabel: "Good" };
  if (score >= 40) return { rating: 2, ratingLabel: "Developing" };
  return { rating: 1, ratingLabel: "Needs Practice" };
}

// Auto-seed Class X Viva Questions safely with concurrency lock & duplicate cleanup. Rows already in the database
// take the seed's marking too (checkpoints, model answer, tips), so a fix to a question reaches students; once per
// server copy is enough.
let seedPromise = null;
let seeded = false;
export async function ensureSeedVivaQuestions() {
  if (seeded) return;
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    try {
      // Remove any accidental duplicate questions from earlier concurrent seeds
      const existing = await VivaQuestion.find({ schoolClass: "10" }).select("_id question").lean();
      const seen = new Set();
      const dupIds = [];
      for (const doc of existing) {
        const key = String(doc.question || "").trim().toLowerCase();
        if (seen.has(key)) {
          dupIds.push(doc._id);
        } else {
          seen.add(key);
        }
      }
      if (dupIds.length > 0) {
        await VivaQuestion.deleteMany({ _id: { $in: dupIds } });
      }

      // Insert seed questions not yet in the database, and bring existing ones up to date
      const seed = CLASS_10_VIVA_QUESTIONS || [];
      if (seed.length > 0) {
        const result = await VivaQuestion.bulkWrite(
          seed.map((q) => ({ updateOne: { filter: { schoolClass: q.schoolClass || "10", question: q.question }, update: { $set: q }, upsert: true } })),
          { ordered: false }
        );
        if (result.upsertedCount) console.log(`Seeded ${result.upsertedCount} Class X Viva Questions`);
      }
      seeded = true;
    } catch (err) {
      console.error("Auto-seed error in Viva controller:", err);
    } finally {
      seedPromise = null;
    }
  })();

  return seedPromise;
}

// ── Rubric Evaluator (Deterministic + Optional AI Enhancement) ────────────────
function evaluateRubric(transcript, questionOrPoints = [], mode = "standard") {
  const isQuestionObj = !Array.isArray(questionOrPoints) && questionOrPoints !== null;
  const rubricPoints = isQuestionObj ? questionOrPoints.rubricPoints || [] : questionOrPoints;
  const modelAnswer = isQuestionObj ? String(questionOrPoints.modelAnswer || "") : "";
  const examinerTip = isQuestionObj ? String(questionOrPoints.examinerTip || "") : "";
  const normalized = String(transcript || "")
    .toLowerCase()
    .replace(/[^\w\s²³+=-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const words = normalized.split(" ").filter(Boolean);
  let totalWeight = 0;
  let earnedWeight = 0;
  const matchedPoints = [];
  const missedPoints = [];

  for (const rp of rubricPoints) {
    const weight = rp.weight || 1;
    totalWeight += weight;
    const keywords = rp.keywords || [];
    const hit = keywords.some((kw) => normalized.includes(kw.toLowerCase()));
    if (hit) {
      earnedWeight += weight;
      matchedPoints.push(rp.point);
    } else {
      missedPoints.push(rp.point);
    }
  }

  let rawScore = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;

  // Clarity/depth bonus or brevity penalty
  if (words.length < 6 && rawScore > 40) {
    rawScore = Math.max(25, rawScore - 15);
  } else if (mode === "strict" && words.length < 12 && rawScore > 50) {
    rawScore = Math.max(40, rawScore - 10);
  }

  const score = Math.min(100, Math.max(0, rawScore));
  const verdict = score >= 80 ? "excellent" : score >= 60 ? "good" : "needs_polish";

  // Elena reads this aloud when the AI could not mark, so it quotes the model answer (written to be spoken) rather
  // than stitching rubric points together.
  const modelLine = modelAnswer.split(/(?<=[.!?])\s+/).map((s) => s.trim()).find(Boolean) || examinerTip;
  let feedback;
  if (rubricPoints.length && !missedPoints.length) {
    feedback = `Excellent, you covered every key point.${examinerTip ? ` One tip: ${examinerTip}` : ""}`;
  } else if (matchedPoints.length) {
    feedback = `Good, you have part of it.${modelLine ? ` A complete answer says: ${modelLine}` : ""}`;
  } else {
    feedback = `Not quite yet.${modelLine ? ` A strong answer says: ${modelLine}` : ""}`;
  }

  return { score, verdict, matchedPoints, missedPoints, feedback };
}

// Only for a deployment with an OpenAI key and no Gemini key.
async function maybeEnhanceFeedbackWithAI(question, transcript, rubricResult) {
  const openaiKey = (process.env.OPENAI_API_KEY || "").trim();
  if (!openaiKey) return rubricResult.feedback;

  const prompt = `You are Elena, a warm, sharp CBSE Class 10 Voice Tutor speaking aloud to a student.
Question: "${question.question}"
Model Answer: "${question.modelAnswer}"
Student's Spoken Answer: "${transcript}"
Rubric Score: ${rubricResult.score}%
Matched Points: ${rubricResult.matchedPoints.join("; ") || "None"}
Missed Points: ${rubricResult.missedPoints.join("; ") || "None"}

Respond in 2 to 3 natural, complete spoken sentences directly to the student:
- If the student says they don't know or asks you to answer, warmly teach them the crisp NCERT answer in 2 to 3 clear spoken sentences.
- Otherwise:
  1) Acknowledge what they got right (or gently correct any misconception in their phrasing).
  2) If anything was missed, explicitly tell them what point they missed AND give them the exact concise sentence they should say as well next time (e.g., "You missed mentioning magnesium oxide — next time you should also say that...").
Do NOT use markdown, bullet points, or asterisks, and do NOT tell them to "review the model answer".`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);

  try {
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openaiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.35,
        max_tokens: 140,
      }),
    });
    if (r.ok) {
      const data = await r.json();
      const text = data?.choices?.[0]?.message?.content?.trim();
      if (text) return text;
    }
  } catch {
    // Silent fallback to deterministic rubric feedback
  } finally {
    clearTimeout(timer);
  }

  return rubricResult.feedback;
}

const CONNECTORS = ["Next question.", "Here is another one.", "Okay, next."];
const MISSED = "Sorry, I did not catch that. Could you say it again?";
const STOP = "Okay, we will stop here. Well done for practising.";
const wordCount = (text) => String(text || "").trim().split(/\s+/).filter(Boolean).length;
const connector = (index, total) => (index === 0 ? "First question." : index === total - 1 ? "Last one." : CONNECTORS[(index - 1) % CONNECTORS.length]);
const firstNameOf = (user) => String(user?.firstName || "").trim().split(/\s+/)[0] || "there";

/**
 * The fixed lines of a session, signed so the speech route will voice them. Everything but the greeting is the
 * same for every student, so it is marked to keep: voiced once, then shared. The connector ("Next one.") is its
 * own line for the same reason.
 */
function script(user, subject, questions) {
  const say = (text) => line(user._id, text, true);
  return {
    ai: aiConfigured(),
    // Elena's own voice for the whole session, or the device's for the whole session: never a switch half way
    natural: speechReady(),
    greeting: say(`Hi ${firstNameOf(user)}, let's start your ${subject} practice.`),
    questions: questions.map((q, i) => [say(connector(i, questions.length)), ...lines(user._id, q.question, true)]),
    // short acknowledgements: one plays while the answer is marked, and the reply cannot start until it ends
    fillers: ["Okay.", "Got it.", "Alright."].map(say),
    // fixed replies to "say that again" and "I don't know", fetched ahead so they play at once
    quick: ["Sure.", "That's okay."].map(say),
    nudge: say("Take your time. Answer when you are ready, or ask me to repeat."),
    missed: say(MISSED),
  };
}

// ── GET /api/v1/viva/subjects?class=10 ───────────────────────────────────────
export const getSubjects = async (req, res) => {
  let { class: schoolClass = "10" } = req.query;
  await ensureSeedVivaQuestions();
  schoolClass = ["8", "9", "10"].includes(String(schoolClass)) ? String(schoolClass) : "10";

  try {
    const subjects = await VivaQuestion.distinct("subject", {
      schoolClass,
      isPublished: true,
    });

    const counts = await Promise.all(
      subjects.map(async (subject) => {
        const chapters = await VivaQuestion.distinct("chapterNo", {
          schoolClass,
          subject,
          isPublished: true,
        });
        const questionCount = await VivaQuestion.countDocuments({
          schoolClass,
          subject,
          isPublished: true,
        });
        return { subject, chapterCount: chapters.length, questionCount };
      })
    );

    return res.json({ success: true, subjects: counts });
  } catch (err) {
    return fail(res, 500, err.message);
  }
};

// ── GET /api/v1/viva/chapters?class=10&subject=Science ───────────────────────
export const getChapters = async (req, res) => {
  let { class: schoolClass = "10", subject } = req.query;
  if (!subject) return fail(res, 400, "subject is required");
  await ensureSeedVivaQuestions();
  schoolClass = ["8", "9", "10"].includes(String(schoolClass)) ? String(schoolClass) : "10";

  try {
    const rows = await VivaQuestion.aggregate([
      { $match: { schoolClass, subject, isPublished: true } },
      {
        $group: {
          _id: { chapterNo: "$chapterNo", chapterTitle: "$chapterTitle" },
          questionCount: { $sum: 1 },
        },
      },
      { $sort: { "_id.chapterNo": 1 } },
    ]);

    const chapters = rows.map((r) => ({
      chapterNo: r._id.chapterNo,
      chapterTitle: r._id.chapterTitle,
      questionCount: r.questionCount,
    }));

    return res.json({ success: true, chapters });
  } catch (err) {
    return fail(res, 500, err.message);
  }
};

// ── POST /api/v1/viva/session/start (Auth required) ──────────────────────────
export const startSession = async (req, res) => {
  const userId = req.user._id;
  let {
    class: schoolClass = "10",
    subject,
    chapterNo,
    mode = "standard",
    difficulty = "mixed",
    count = 5,
  } = req.body;

  if (!subject) return fail(res, 400, "subject is required");
  schoolClass = ["8", "9", "10"].includes(String(schoolClass)) ? String(schoolClass) : "10";

  await ensureSeedVivaQuestions();

  try {
    const filter = { schoolClass, subject, isPublished: true };
    if (chapterNo) filter.chapterNo = Number(chapterNo);
    if (difficulty && difficulty !== "mixed") filter.difficulty = difficulty;

    let pool = await VivaQuestion.find(filter).lean();

    // Fallback to all difficulties in chapter/subject if filtered pool is empty
    if (pool.length === 0 && difficulty !== "mixed") {
      delete filter.difficulty;
      pool = await VivaQuestion.find(filter).lean();
    }

    if (pool.length === 0) {
      return fail(res, 404, "No viva questions found for this selection.");
    }

    // Deduplicate by question text so the same prompt is never asked twice in one session
    const seenQuestions = new Set();
    const uniquePool = pool.filter((q) => {
      const key = String(q.question || "").trim().toLowerCase();
      if (seenQuestions.has(key)) return false;
      seenQuestions.add(key);
      return true;
    });

    // Shuffle and slice
    const shuffled = [...uniquePool].sort(() => Math.random() - 0.5);
    const chosen = shuffled.slice(0, Math.min(Number(count) || 5, shuffled.length));

    const chapterTitle = chapterNo
      ? chosen[0]?.chapterTitle || `Chapter ${chapterNo}`
      : "All Chapters";

    const session = await VivaSession.create({
      userId,
      schoolClass,
      subject,
      chapterNo: chapterNo ? Number(chapterNo) : null,
      chapterTitle,
      mode,
      difficulty,
      totalQuestions: chosen.length,
      questions: chosen.map((q) => q._id),
      evaluations: [],
      status: "in_progress",
    });

    const sanitizedQuestions = chosen.map((q) => ({
      id: q._id,
      subject: q.subject,
      chapterNo: q.chapterNo,
      chapterTitle: q.chapterTitle,
      difficulty: q.difficulty,
      examinerContext: q.examinerContext,
      question: q.question,
      hint: q.hint,
      rubricCount: q.rubricPoints?.length || 0,
    }));

    return res.status(201).json({
      success: true,
      sessionId: session._id,
      totalQuestions: chosen.length,
      mode,
      questions: sanitizedQuestions,
      voice: script(req.user, subject, sanitizedQuestions),
    });
  } catch (err) {
    return fail(res, 500, err.message);
  }
};

// ── POST /api/v1/viva/session/:sessionId/answer (Auth required) ──────────────
export const submitAnswer = async (req, res) => {
  const { sessionId } = req.params;
  const userId = req.user._id;
  const { questionIndex, transcript = "", audio, inputMode = "text", responseMs = 0, attempt = 0 } = req.body;
  const typed = String(transcript || "").trim().slice(0, 4000);
  const sound = audio?.data;

  if (audio && (audio.mimeType !== "audio/wav" || typeof sound !== "string" || !sound.startsWith("UklGR") || sound.length > MAX_AUDIO_CHARS)) {
    return fail(res, 400, "The recording must be a WAV of at most about a minute");
  }
  const index = Number(questionIndex);
  if (!Number.isInteger(index) || index < 0 || (!typed && !sound)) {
    return fail(res, 400, "questionIndex and an answer are required");
  }

  try {
    const session = await VivaSession.findOne({ _id: sessionId, userId });
    if (!session) return fail(res, 404, "Viva session not found");
    // a finished session's marks are final
    if (session.status !== "in_progress") return fail(res, 409, "This session has ended");

    const qId = session.questions[index];
    if (!qId) return fail(res, 400, "Invalid questionIndex");

    const question = await VivaQuestion.findById(qId).lean();
    if (!question) return fail(res, 404, "Viva question not found");

    // What the student said: Whisper's words for a recording, else what they typed (or the device's captions).
    // Whisper hears only this answer, so the marking model never has to guess the words from audio.
    let words = typed;
    let heardByWhisper = false;
    if (sound && groqConfigured()) {
      try {
        words = await groqHear(sound, hintFor(question));
        heardByWhisper = true;
      } catch (error) {
        console.error("Viva transcription failed:", error.message);
      }
    }
    const askAgain = (transcript) => {
      const say = [line(userId, MISSED, true)];
      warmSpeech(req.user, say);
      return res.json({ success: true, intent: "unclear", transcript, reply: MISSED, say });
    };
    // nothing intelligible in the recording: ask again, without using an AI message
    if (heardByWhisper && !words) return askAgain("");

    let heard = null;
    let outOfAi = false;
    // "I don't know", "say that again" and "stop" need no examiner, and use no AI message
    const quick = heardByWhisper || !sound ? quickIntent(words) : null;
    if (quick === "dont_know") {
      const points = question.rubricPoints || [];
      const teach = teachFrom(question);
      // the same for every student, so its voice is stored once and shared
      heard = { intent: "dont_know", shared: true, transcript: words, score: 0, matchedPoints: [], missedPoints: points.map((p) => p.point), reply: teach ? `That's okay. ${teach}` : "That's okay. Let's look at it in the review." };
    } else if (quick === "repeat") {
      heard = { intent: "repeat", transcript: words, reply: "Sure." };
    } else if (quick === "stop") {
      heard = { intent: "stop", transcript: words, reply: STOP };
    } else if (aiConfigured()) {
      await awaitDoubtIndexes();
      const ai = await reserveAi(req.user);
      if (ai.ok) {
        // a student whose app gave up waiting got nothing for this message, so it is given back
        let refunded = false;
        const refund = () => { if (!refunded) { refunded = true; return refundFailedAi(req.user, ai.day).catch(() => {}); } return null; };
        res.on("close", () => { if (!res.writableFinished) refund(); });
        try {
          // the model reads Whisper's words; it hears the recording itself only when Whisper could not
          heard = await hearAnswer({ question, mode: session.mode, audio: heardByWhisper ? undefined : sound, text: words, studentName: firstNameOf(req.user), askedBefore: Math.max(0, Number(attempt) || 0), lastReply: session.evaluations.at(-1)?.feedback });
        } catch (error) {
          console.error("Viva listening failed:", error.message);
          await refund();
        }
      } else outOfAi = true;
    }

    // Without it, the words heard (or typed) are marked against the checklist.
    if (!heard) {
      if (!words) {
        return outOfAi
          ? fail(res, 429, "You have used today's AI messages. Voice answers are marked from your device's captions or typing until midnight.", { code: "ai_daily_limit" })
          : fail(res, 502, "Elena could not hear that clearly. Please say it again, or type it.", { code: "voice_unclear" });
      }
      const rubricResult = evaluateRubric(words, question, session.mode);
      let reply = rubricResult.feedback;
      if (!aiConfigured() && process.env.OPENAI_API_KEY) {
        await awaitDoubtIndexes();
        const ai = await reserveAi(req.user);
        if (ai.ok) {
          reply = await maybeEnhanceFeedbackWithAI(question, words, rubricResult);
          if (reply === rubricResult.feedback) await refundFailedAi(req.user, ai.day);
        }
      }
      heard = { ...rubricResult, intent: "answer", transcript: words, reply };
    }

    // A word or two that meets no checkpoint, on the first try, is more likely a misheard fragment than an answer:
    // asked again once, it is marked the second time.
    if (heard.intent === "answer" && sound && !(Number(attempt) > 0) && wordCount(heard.transcript) <= 2 && !heard.matchedPoints?.length) {
      return askAgain(heard.transcript);
    }

    // "Say that again", a hint, silence or "stop" are part of the conversation, not an answer to mark.
    if (heard.intent !== "answer" && heard.intent !== "dont_know") {
      const reply = oneQuestion(heard.reply) || (heard.intent === "unclear" ? MISSED : "Sure.");
      const say = lines(userId, reply, [MISSED, STOP, "Sure."].includes(reply));
      warmSpeech(req.user, say);
      return res.json({ success: true, intent: heard.intent, transcript: heard.transcript, reply, say });
    }
    // after an answer the next question follows at once, so Elena's reply must not ask anything
    heard.reply = withoutQuestions(heard.reply);
    const verdict = heard.score >= 80 ? "excellent" : heard.score >= 60 ? "good" : "needs_polish";
    const feedback = heard.reply || evaluateRubric(heard.transcript, question, session.mode).feedback;

    const evalEntry = {
      questionId: question._id,
      questionIndex: index,
      transcript: heard.transcript || "(no answer)",
      inputMode: inputMode === "voice" ? "voice" : "text",
      score: heard.score,
      verdict,
      matchedPoints: heard.matchedPoints,
      missedPoints: heard.missedPoints,
      feedback,
      responseMs: Number(responseMs) || 0,
    };

    // Replace if already evaluated at this index, else push
    const existingIdx = session.evaluations.findIndex(
      (e) => e.questionIndex === index
    );
    if (existingIdx >= 0) {
      session.evaluations[existingIdx] = evalEntry;
    } else {
      session.evaluations.push(evalEntry);
    }

    // Recompute session totals & rating
    const totalEval = session.evaluations.length;
    const sumScore = session.evaluations.reduce((acc, e) => acc + e.score, 0);
    session.overallScore = totalEval > 0 ? Math.round(sumScore / totalEval) : 0;
    const { rating, ratingLabel } = computeRating(session.overallScore);
    session.rating = rating;
    session.ratingLabel = ratingLabel;
    session.strongCount = session.evaluations.filter((e) => e.score >= 70).length;
    session.needsWorkCount = session.evaluations.filter((e) => e.score < 70).length;

    if (totalEval >= session.totalQuestions) {
      session.status = "completed";
      session.completedAt = new Date();
    }

    await session.save();

    const done = session.status === "completed";
    const say = lines(userId, feedback, heard.shared === true);
    warmSpeech(req.user, say); // Elena's reply starts being voiced before the browser asks for it
    return res.json({
      success: true,
      intent: heard.intent,
      say,
      closing: done
        ? lines(userId, `That is all ${session.totalQuestions} questions, ${firstNameOf(req.user)}. You scored ${session.overallScore} percent. Let's see how you did.`)
        : null,
      evaluation: evalEntry,
      modelAnswer: question.modelAnswer,
      examinerTip: question.examinerTip,
      followUpQuestion: question.followUpQuestion,
      sessionComplete: session.status === "completed",
      overallScore: session.overallScore,
      rating: session.rating,
      ratingLabel: session.ratingLabel,
    });
  } catch (err) {
    return fail(res, 500, err.message);
  }
};

// ── POST /api/v1/viva/speech (Auth required) ─────────────────────────────────
export const speech = async (req, res) => {
  const { text, key, keep = false } = req.body || {};
  if (typeof text !== "string" || !text.trim() || text.length > 700 || !isOurLine(req.user._id, text, key, keep === true)) {
    return fail(res, 403, "Only Elena's own lines can be voiced");
  }
  if (!groqConfigured() && !aiConfigured()) return fail(res, 503, "Natural voice is not set up", { code: "no_voice" });
  try {
    return res.json({ success: true, mimeType: "audio/wav", audio: await voiceFor(req.user, text, keep === true) });
  } catch (error) {
    if (error.code === "voice_limit") return fail(res, 429, error.message, { code: "voice_limit" });
    console.error("Viva speech failed:", error.message);
    // busy or briefly failing: the next line may well work
    return fail(res, 502, "Voice is unavailable right now", { code: "voice_busy" });
  }
};

// ── GET /api/v1/viva/session/:sessionId/result (Auth required) ───────────────
export const getResult = async (req, res) => {
  const { sessionId } = req.params;
  const userId = req.user._id;

  try {
    const session = await VivaSession.findOne({ _id: sessionId, userId })
      .populate("questions")
      .lean();
    if (!session) return fail(res, 404, "Viva session not found");

    const items = (session.questions || []).map((q, idx) => {
      const ev = (session.evaluations || []).find((e) => e.questionIndex === idx);
      return {
        questionIndex: idx,
        question: q.question,
        chapterTitle: q.chapterTitle,
        difficulty: q.difficulty,
        examinerContext: q.examinerContext,
        modelAnswer: q.modelAnswer,
        examinerTip: q.examinerTip,
        followUpQuestion: q.followUpQuestion,
        evaluation: ev || null,
      };
    });

    return res.json({
      success: true,
      session: {
        _id: session._id,
        subject: session.subject,
        chapterNo: session.chapterNo,
        chapterTitle: session.chapterTitle,
        mode: session.mode,
        totalQuestions: session.totalQuestions,
        overallScore: session.overallScore,
        rating: session.rating,
        ratingLabel: session.ratingLabel,
        strongCount: session.strongCount,
        needsWorkCount: session.needsWorkCount,
        completedAt: session.completedAt || session.updatedAt,
      },
      conversationLog: session.conversationLog || [],
      items,
    });
  } catch (err) {
    return fail(res, 500, err.message);
  }
};

// ── POST /api/v1/viva/session/:sessionId/complete (Auth required) ────────────
export const completeSession = async (req, res) => {
  const { sessionId } = req.params;
  const userId = req.user._id;
  const { conversationLog = [], status = "completed" } = req.body;

  try {
    const session = await VivaSession.findOne({ _id: sessionId, userId });
    if (!session) return fail(res, 404, "Viva session not found");

    const KINDS = ["greeting", "question", "answer", "feedback", "system"];
    if (Array.isArray(conversationLog) && conversationLog.length > 0) {
      // only well-formed turns, so one bad line cannot lose the whole transcript
      session.conversationLog = conversationLog.filter((m) => String(m?.text || "").trim()).slice(0, 300).map((m) => ({
        speaker: m.speaker === "student" ? "student" : "elena",
        text: String(m.text).slice(0, 4000),
        kind: KINDS.includes(m.kind) ? m.kind : "system",
        score: typeof m.score === "number" ? m.score : null,
        timestamp: m.timestamp ? new Date(m.timestamp) : new Date(),
      }));
    }

    // a session left before any answer was marked is not a 0% result
    if (status === "declined" || session.evaluations.length === 0) {
      session.status = "declined";
    } else {
      session.status = "completed";
      session.completedAt = session.completedAt || new Date();
      if (!session.rating && session.evaluations.length > 0) {
        const { rating, ratingLabel } = computeRating(session.overallScore);
        session.rating = rating;
        session.ratingLabel = ratingLabel;
      }
    }

    await session.save();
    return res.json({
      success: true,
      status: session.status,
      overallScore: session.overallScore,
      rating: session.rating,
      ratingLabel: session.ratingLabel,
    });
  } catch (err) {
    return fail(res, 500, err.message);
  }
};

// ── GET /api/v1/viva/history (Auth required) ─────────────────────────────────
export const getHistory = async (req, res) => {
  try {
    const sessions = await VivaSession.find({
      userId: req.user._id,
      status: "completed",
    })
      .sort({ completedAt: -1 })
      .limit(15)
      .select("-questions -evaluations -conversationLog")
      .lean();

    return res.json({ success: true, sessions });
  } catch (err) {
    return fail(res, 500, err.message);
  }
};

// ── GET /api/v1/viva/stats (Auth required) ───────────────────────────────────
export const getStats = async (req, res) => {
  try {
    const completed = await VivaSession.find({
      userId: req.user._id,
      status: "completed",
    }).lean();

    const totalSessions = completed.length;
    const avgScore =
      totalSessions > 0
        ? Math.round(completed.reduce((acc, s) => acc + (s.overallScore || 0), 0) / totalSessions)
        : 0;

    return res.json({
      success: true,
      totalSessions,
      avgScore,
    });
  } catch (err) {
    return fail(res, 500, err.message);
  }
};
