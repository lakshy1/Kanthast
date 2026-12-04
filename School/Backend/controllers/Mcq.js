// Mcq.js — controller for Practice Studio MCQ module
// Routes: /api/v1/mcq/*
import mongoose from "mongoose";
import McqQuestion from "../models/McqQuestion.js";
import McqSession from "../models/McqSession.js";
import McqProgress from "../models/McqProgress.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CLASS_10_MCQ_QUESTIONS } from "../data/class10McqSeed.js";

// The question bank ships with the code: the old Class X seed plus data/mcq/class-<n>/*.json (see scripts/mcq-bank.mjs).
// Once per process it is written into the collection: new questions are added, edited ones updated (matched by
// class, subject and stem), and bank questions that left the files are unpublished.
const BANK_DIR = fileURLToPath(new URL("../data/mcq/", import.meta.url));
export function bankQuestions() {
  const out = (CLASS_10_MCQ_QUESTIONS || []).map((q) => ({ ...q, createdBy: "seed" }));
  const files = fs.existsSync(BANK_DIR) ? fs.readdirSync(BANK_DIR, { recursive: true }).filter((f) => f.endsWith(".json")) : [];
  for (const file of files) {
    const data = JSON.parse(fs.readFileSync(path.join(BANK_DIR, file), "utf8"));
    for (const q of data.questions || []) {
      out.push({
        schoolClass: String(data.class), subject: data.subject, chapterNo: q.chapterNo, chapterTitle: q.chapterTitle,
        topicNo: q.topicNo ?? null, topicTitle: q.topicTitle || "", stem: q.stem.trim(), options: q.options,
        correctIndex: q.correctIndex, explanation: q.explanation, keyConcept: q.keyConcept || "",
        difficulty: q.difficulty || 2, tags: q.tags || [], isPublished: true, createdBy: "bank",
      });
    }
  }
  return out;
}

let synced = null;
function ensureSeedQuestions() {
  synced ||= (async () => {
    const all = bankQuestions();
    const key = (q) => `${q.schoolClass}|${q.subject}|${String(q.stem).trim().toLowerCase()}`;
    const unique = [...new Map(all.map((q) => [key(q), q])).values()];
    await McqQuestion.bulkWrite(
      unique.map((q) => ({ updateOne: { filter: { schoolClass: q.schoolClass, subject: q.subject, stem: q.stem }, update: { $set: q }, upsert: true } })),
      { ordered: false }
    );
    const keep = new Set(unique.map(key));
    const stale = (await McqQuestion.find({ createdBy: "bank", isPublished: true }).select("schoolClass subject stem").lean()).filter((q) => !keep.has(key(q)));
    if (stale.length) await McqQuestion.updateMany({ _id: { $in: stale.map((q) => q._id) } }, { isPublished: false });
  })().catch((err) => {
    synced = null; // try again on the next request
    console.error("MCQ bank sync failed:", err);
  });
  return synced;
}

const CLASSES = ["8", "9", "10"];
const classOf = (value) => (CLASSES.includes(String(value)) ? String(value) : "10");

// ── helpers ──────────────────────────────────────────────────────────────────

// A 500 never carries the raw error text (database and library messages are for the log, not the student).
const fail = (res, status, message, extra = {}) => {
  if (status === 500) {
    console.error("[practice]", message);
    message = "Something went wrong. Please try again.";
  }
  return res.status(status).json({ success: false, message, ...extra });
};

// Strip the correct answer index + distractor notes before sending to client.
// The client shuffles the options array by itself — we return a shuffleSeed so
// the server can verify the submission with the same mapping.
function safeQuestion(q, shuffleSeed) {
  const opts = shuffleSeed
    ? shuffleSeed.map((i) => ({ text: q.options[i].text }))
    : q.options.map((o) => ({ text: o.text }));

  return {
    id: q._id,
    stem: q.stem,
    options: opts,
    subject: q.subject,
    chapterNo: q.chapterNo,
    chapterTitle: q.chapterTitle,
    topicNo: q.topicNo,
    topicTitle: q.topicTitle,
    difficulty: q.difficulty,
    source: q.tags?.[0] === "board" ? q.tags[1] || "" : "", // e.g. "CBSE Board 2025"
    shuffleSeed, // the index permutation: opts[0] = original options[shuffleSeed[0]]
  };
}

// "Both a and b", "All of the above" and the like only make sense in their written order.
const POSITIONAL = /^\s*(?:(?:both|neither)\s+\(?[a-d]\)?\s*(?:and|nor|&)\s*\(?[a-d]\)?|\(?[a-d]\)?\s*(?:and|&)\s*\(?[a-d]\)?|(?:all|none) of (?:the|these)(?: above| options| statements)?)\s*\.?\s*$/i;

// Fisher-Yates shuffle for option indices [0,1,2,3]; questions with positional options keep their order.
function shuffleIndices(q) {
  const a = [0, 1, 2, 3];
  if (q?.options?.some((o) => POSITIONAL.test(String(o?.text || "")))) return a;
  for (let i = 3; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ── GET /api/v1/mcq/subjects?class=10 ────────────────────────────────────────
// Lists subjects that have published questions for a given class.
export const getSubjects = async (req, res) => {
  const schoolClass = classOf(req.query.class);
  await ensureSeedQuestions();

  try {
    const subjects = await McqQuestion.distinct("subject", {
      schoolClass,
      isPublished: true,
    });
    // Return chapter counts per subject for the picker UI
    const counts = await Promise.all(
      subjects.map(async (subject) => {
        const chapters = await McqQuestion.distinct("chapterNo", {
          schoolClass,
          subject,
          isPublished: true,
        });
        const questionCount = await McqQuestion.countDocuments({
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

// ── GET /api/v1/mcq/chapters?class=10&subject=Science ────────────────────────
export const getChapters = async (req, res) => {
  const schoolClass = classOf(req.query.class);
  const { subject } = req.query;
  if (!subject) return fail(res, 400, "subject is required");
  await ensureSeedQuestions();

  try {
    const rows = await McqQuestion.aggregate([
      { $match: { schoolClass, subject, isPublished: true } },
      {
        $group: {
          _id: "$chapterNo",
          chapterTitle: { $last: "$chapterTitle" },
          questionCount: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);
    const chapters = rows.map((r) => ({
      chapterNo: r._id,
      chapterTitle: r.chapterTitle,
      questionCount: r.questionCount,
    }));
    return res.json({ success: true, chapters });
  } catch (err) {
    return fail(res, 500, err.message);
  }
};

// ── POST /api/v1/mcq/session/start (auth required) ───────────────────────────
// Body: { class, subject, chapterNo?, mode, difficulty, count }
// Returns the first question (with shuffled options) + session id.
export const startSession = async (req, res) => {
  const userId = req.user._id;
  const schoolClass = classOf(req.body.class);
  let {
    subject,
    chapterNo,
    mode = "practice",
    difficulty = "mixed",
    count = 10,
  } = req.body;
  count = Math.min(Math.max(Math.trunc(Number(count)) || 10, 1), 40);

  if (typeof subject !== "string" || !subject) return fail(res, 400, "subject is required");
  if (mode !== "test") mode = "practice";

  await ensureSeedQuestions();

  try {
    // Build filter
    const filter = { schoolClass, subject, isPublished: true };
    if (chapterNo) filter.chapterNo = Number(chapterNo);
    if (difficulty !== "mixed") filter.difficulty = { easy: 1, medium: 2, hard: 3 }[difficulty];

    // Pull questions — priority order: due for review first, then random
    const dueIds = await McqProgress.find({
      user: userId,
      nextReviewAt: { $lte: new Date() },
    })
      .sort({ nextReviewAt: 1 })
      .select("question")
      .lean();

    const dueSet = new Set(dueIds.map((d) => String(d.question)));
    const allQs = await McqQuestion.find(filter)
      .select("_id difficulty")
      .lean();

    if (allQs.length === 0)
      return fail(res, 404, "No questions found for this selection. Try a different subject or chapter.");

    // Sort: due questions first, then random
    const due = allQs.filter((q) => dueSet.has(String(q._id)));
    const fresh = allQs.filter((q) => !dueSet.has(String(q._id))).sort(() => Math.random() - 0.5);
    const pool = [...due, ...fresh].slice(0, count);

    const questionIds = pool.map((q) => q._id);

    const firstQ = await McqQuestion.findById(questionIds[0]).lean();
    const seed = shuffleIndices(firstQ);

    const session = await McqSession.create({
      user: userId,
      shuffleSeeds: [seed],
      schoolClass,
      subject,
      chapterNo: chapterNo ? Number(chapterNo) : null,
      mode,
      difficulty,
      questionIds,
      totalQuestions: questionIds.length,
    });

    // Return the first question (safe)
    return res.status(201).json({
      success: true,
      sessionId: session._id,
      totalQuestions: questionIds.length,
      currentIndex: 0,
      question: safeQuestion(firstQ, seed),
    });
  } catch (err) {
    return fail(res, 500, err.message);
  }
};

// ── POST /api/v1/mcq/session/:sessionId/answer ───────────────────────────────
// Body: { questionIndex, chosenShuffledIndex, responseMs }  (a shuffleSeed in the body is ignored: the
// server remembers the order it showed). Questions are answered once each, in order.
// Returns: verdict + explanation + (if not last) next question. In an exam (mode "test") the verdict
// and explanation are withheld until the session is finished and read from /result.
export const submitAnswer = async (req, res) => {
  const userId = req.user._id;
  const { sessionId } = req.params;
  if (!mongoose.isValidObjectId(sessionId)) return fail(res, 404, "Session not found.");
  const { questionIndex, chosenShuffledIndex } = req.body;
  const responseMs = Number.isFinite(Number(req.body.responseMs)) ? Math.min(Math.max(Number(req.body.responseMs), 0), 3_600_000) : null;

  try {
    const session = await McqSession.findOne({ _id: sessionId, user: userId }).lean();
    if (!session) return fail(res, 404, "Session not found.");
    if (session.status !== "active") return fail(res, 400, "Session is already complete.");

    const qIndex = Number(questionIndex);
    if (!Number.isInteger(qIndex) || qIndex < 0 || qIndex >= session.questionIds.length)
      return fail(res, 400, "Invalid question index.");
    if (qIndex < session.answers.length) return fail(res, 409, "That question was already answered.");
    if (qIndex > session.answers.length) return fail(res, 409, "Answer the questions in order.");
    const chosen = chosenShuffledIndex == null ? null : Number(chosenShuffledIndex);
    if (chosen !== null && !(Number.isInteger(chosen) && chosen >= 0 && chosen < 4))
      return fail(res, 400, "Invalid option.");

    const questionId = session.questionIds[qIndex];
    const q = await McqQuestion.findById(questionId).lean();
    if (!q) return fail(res, 500, "Question not found.");

    // Reverse the shuffle the server itself showed to get the original option index the student picked.
    const seed = session.shuffleSeeds?.[qIndex] || [0, 1, 2, 3];
    const originalIndex = chosen === null ? null : seed[chosen];

    const isCorrect = originalIndex === q.correctIndex;
    const chosenOption = q.options[originalIndex];
    const correctOption = q.options[q.correctIndex];

    // Record the answer once: the filter refuses a second answer to the same question, even a parallel one.
    const recorded = await McqSession.updateOne(
      { _id: sessionId, status: "active", "answers.questionId": { $ne: questionId } },
      {
        $push: {
          answers: {
            questionId,
            chosenIndex: originalIndex ?? null,
            isCorrect,
            responseMs: responseMs ?? null,
            answeredAt: new Date(),
          },
        },
      }
    );
    if (!recorded.modifiedCount) return fail(res, 409, "That question was already answered.");

    // Update spaced-repetition progress
    let grade;
    if (originalIndex == null) grade = 1; // skipped
    else if (!isCorrect) grade = 1;
    else if (responseMs && responseMs < 8000) grade = 5; // quick correct
    else if (responseMs && responseMs < 20000) grade = 4; // normal correct
    else grade = 3; // slow correct

    const progress = await McqProgress.findOne({ user: userId, question: questionId });
    if (progress) {
      McqProgress.sm2Update(progress, grade);
      progress.totalAttempts += 1;
      if (isCorrect) progress.totalCorrect += 1;
      progress.lastAnsweredAt = new Date();
      progress.lastCorrect = isCorrect;
      await progress.save();
    } else {
      const newP = new McqProgress({ user: userId, question: questionId });
      McqProgress.sm2Update(newP, grade);
      newP.totalAttempts = 1;
      newP.totalCorrect = isCorrect ? 1 : 0;
      newP.lastAnsweredAt = new Date();
      newP.lastCorrect = isCorrect;
      await newP.save();
    }

    // Build feedback payload (distractor note for wrong picks)
    const distractorNote =
      !isCorrect && chosenOption?.distractorNote ? chosenOption.distractorNote : "";

    const feedback = {
      isCorrect,
      correctIndex: q.correctIndex, // original index
      correctText: correctOption.text,
      explanation: q.explanation,
      keyConcept: q.keyConcept || "",
      distractorNote,
    };

    // Exams keep the verdict back; the student gets it with the results.
    const shown = session.mode === "test" ? undefined : feedback;

    // Check if more questions remain
    const nextIndex = qIndex + 1;
    const isLast = nextIndex >= session.questionIds.length;

    if (isLast) {
      // Close the session
      const freshAnswers = (await McqSession.findById(sessionId).select("answers").lean()).answers;
      const allAnswers = [...(freshAnswers || [])];
      const correctCount = allAnswers.filter((a) => a.isCorrect).length;
      const timeTakenMs = freshAnswers.length
        ? freshAnswers.reduce((acc, a) => acc + (a.responseMs || 0), 0)
        : null;

      await McqSession.updateOne(
        { _id: sessionId },
        {
          $set: {
            status: "done",
            correctCount,
            score: Math.round((correctCount / session.totalQuestions) * 100),
            timeTakenMs,
            completedAt: new Date(),
          },
        }
      );
      return res.json({ success: true, feedback: shown, isLast: true, nextIndex: null });
    }

    // Fetch next question
    const nextQ = await McqQuestion.findById(session.questionIds[nextIndex]).lean();
    const nextSeed = shuffleIndices(nextQ);
    await McqSession.updateOne(
      { _id: sessionId, $expr: { $eq: [{ $size: "$shuffleSeeds" }, nextIndex] } },
      { $push: { shuffleSeeds: nextSeed } }
    );

    return res.json({
      success: true,
      feedback: shown,
      isLast: false,
      nextIndex,
      nextQuestion: safeQuestion(nextQ, nextSeed),
    });
  } catch (err) {
    return fail(res, 500, err.message);
  }
};

// ── GET /api/v1/mcq/session/:sessionId/result ────────────────────────────────
export const getResult = async (req, res) => {
  const userId = req.user._id;
  const { sessionId } = req.params;
  if (!mongoose.isValidObjectId(sessionId)) return fail(res, 404, "Session not found.");
  try {
    const session = await McqSession.findOne({ _id: sessionId, user: userId })
      .populate("questionIds", "stem subject chapterTitle difficulty options correctIndex explanation keyConcept")
      .lean();
    if (!session) return fail(res, 404, "Session not found.");
    if (session.mode === "test" && session.status === "active")
      return fail(res, 403, "Finish the exam to see the answers.");

    // Build a rich question review
    const review = session.answers.map((a, i) => {
      const q = session.questionIds.find((x) => String(x?._id) === String(a.questionId));
      const chosenText = (a.chosenIndex !== null && q?.options?.[a.chosenIndex])
        ? q.options[a.chosenIndex].text
        : "Skipped / Unanswered";
      const correctText = (q?.correctIndex != null && q?.options?.[q.correctIndex])
        ? q.options[q.correctIndex].text
        : "";
      const chosenDistractorNote = (a.chosenIndex !== null && q?.options?.[a.chosenIndex])
        ? q.options[a.chosenIndex].distractorNote
        : "";

      return {
        questionId: q?._id,
        index: i + 1,
        stem: q?.stem,
        subject: q?.subject,
        chapterTitle: q?.chapterTitle,
        difficulty: q?.difficulty,
        isCorrect: a.isCorrect,
        chosenIndex: a.chosenIndex,
        chosenText,
        correctIndex: q?.correctIndex,
        correctText,
        distractorNote: chosenDistractorNote,
        explanation: q?.explanation,
        keyConcept: q?.keyConcept,
        responseMs: a.responseMs,
      };
    });

    return res.json({
      success: true,
      session: {
        id: session._id,
        subject: session.subject,
        chapterNo: session.chapterNo,
        mode: session.mode,
        difficulty: session.difficulty,
        status: session.status,
        score: session.score,
        correctCount: session.correctCount,
        totalQuestions: session.totalQuestions,
        timeTakenMs: session.timeTakenMs,
        completedAt: session.completedAt,
        review,
      },
    });
  } catch (err) {
    return fail(res, 500, err.message);
  }
};

// ── GET /api/v1/mcq/history (auth) ───────────────────────────────────────────
export const getHistory = async (req, res) => {
  const userId = req.user._id;
  try {
    const sessions = await McqSession.find({ user: userId, status: "done" })
      .sort({ completedAt: -1 })
      .limit(20)
      .select("subject chapterNo mode score correctCount totalQuestions timeTakenMs completedAt")
      .lean();
    return res.json({ success: true, sessions });
  } catch (err) {
    return fail(res, 500, err.message);
  }
};

// ── GET /api/v1/mcq/stats (auth) ─────────────────────────────────────────────
// Returns per-subject mastery percentages for the dashboard widget.
export const getStats = async (req, res) => {
  const userId = req.user._id;
  let { class: schoolClass = "10" } = req.query;
  try {
    const filter = { user: userId, status: "done" };
    if (schoolClass && schoolClass !== "all") {
      filter.schoolClass = schoolClass;
    }
    const sessions = await McqSession.find(filter).select("subject correctCount totalQuestions").lean();

    const bySubject = {};
    for (const s of sessions) {
      if (!bySubject[s.subject]) bySubject[s.subject] = { correct: 0, total: 0 };
      bySubject[s.subject].correct += s.correctCount;
      bySubject[s.subject].total += s.totalQuestions;
    }

    const stats = Object.entries(bySubject).map(([subject, { correct, total }]) => ({
      subject,
      mastery: total > 0 ? Math.round((correct / total) * 100) : 0,
      questionsAttempted: total,
    }));

    return res.json({ success: true, stats });
  } catch (err) {
    return fail(res, 500, err.message);
  }
};

// ── Admin: seed questions (admin only) ───────────────────────────────────────
export const seedQuestions = async (req, res) => {
  const { questions } = req.body;
  if (!Array.isArray(questions) || questions.length === 0)
    return fail(res, 400, "questions array required");
  try {
    const inserted = await McqQuestion.insertMany(questions, { ordered: false });
    return res.status(201).json({ success: true, inserted: inserted.length });
  } catch (err) {
    return fail(res, 500, err.message);
  }
};
