// pages/McqPractice.jsx
// MCQ practice: set up, answer one question at a time, then review. Layout lives in PracticeKit.
import { haptic } from "../native";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion as Motion, AnimatePresence } from "framer-motion";
import { Helmet } from "react-helmet-async";
import {
  FiArrowLeft, FiArrowRight, FiBookOpen, FiCheck, FiCheckCircle, FiClock, FiInfo, FiList, FiRotateCcw, FiX, FiXCircle, FiZap, FiAlertCircle,
} from "react-icons/fi";
import {
  fetchSubjects,
  fetchChapters,
  startMcqSession,
  submitMcqAnswer,
  getMcqResult,
  getMcqHistory
} from "../utils/practiceApi";
import { getSelectedSchoolClass } from "../utils/schoolCatalogData";
import "../styles/practice-studio.css";
import { Choice, PracticeSetup, Results, SessionBar } from "../components/practice/PracticeKit";

const hasAuth = () =>
  Boolean(localStorage.getItem("kanthastSchoolToken") && localStorage.getItem("kanthastSchoolUser"));

const LETTERS = ["A", "B", "C", "D"];
const DIFF_LABELS = { 1: "Easy", 2: "Medium", 3: "Hard" };
const DIFF_CLASSES = { 1: "diff-easy", 2: "diff-medium", 3: "diff-hard" };
const COUNT_OPTIONS = [5, 10, 15, 20];

const cardVariants = {
  enter: (dir) => ({ x: dir > 0 ? 48 : -48, opacity: 0 }),
  center: { x: 0, opacity: 1, transition: { type: "spring", stiffness: 340, damping: 32 } },
  exit: (dir) => ({ x: dir > 0 ? -48 : 48, opacity: 0, transition: { duration: 0.16 } }),
};

function StreakBadge({ streak }) {
  return (
    <Motion.span className="kp-streak" initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5 }} transition={{ type: "spring", stiffness: 420, damping: 20 }}>
      <span aria-hidden="true">🔥</span> {streak} in a row
    </Motion.span>
  );
}

function OptionCard({ letter, text, state, onClick, locked }) {
  const mark = state === "correct" || state === "correct-unselected" ? "Correct" : state === "incorrect" ? "Your answer" : null;
  return (
    <button
      type="button"
      className="kp-option"
      data-state={state || undefined}
      onClick={locked ? undefined : onClick}
      aria-disabled={locked}
      aria-pressed={state === "selected"}
      aria-label={`Option ${letter}: ${text}${mark ? `. ${mark}` : ""}`}
    >
      <kbd aria-hidden="true">{letter}</kbd>
      <span>{text}</span>
      {mark && <em>{state === "incorrect" ? <FiXCircle aria-hidden="true" /> : <FiCheckCircle aria-hidden="true" />} {mark}</em>}
    </button>
  );
}

function ExplanationPanel({ feedback, shuffleSeed }) {
  const correct = shuffleSeed ? shuffleSeed.indexOf(feedback.correctIndex) : feedback.correctIndex;
  return (
    <Motion.div
      className={`kp-explain ${feedback.isCorrect ? "is-right" : "is-wrong"}`}
      role="status"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      // On a short screen the explanation arrives below the fold.
      onAnimationComplete={() => document.querySelector(".kp-explain")?.scrollIntoView({ block: "nearest", behavior: "smooth" })}
    >
      <h3>
        {feedback.isCorrect ? <FiCheckCircle aria-hidden="true" /> : <FiXCircle aria-hidden="true" />}
        {feedback.isCorrect ? "Correct. Well done." : `The answer is ${LETTERS[correct] || "?"}: ${feedback.correctText}`}
      </h3>
      {!feedback.isCorrect && feedback.distractorNote && <p><b>Why it tempts: </b>{feedback.distractorNote}</p>}
      <p>{feedback.explanation}</p>
      {feedback.keyConcept && <span><FiZap aria-hidden="true" /> {feedback.keyConcept}</span>}
    </Motion.div>
  );
}

// ── Enhanced Question Review Modal ────────────────────────────────────────────
function ReviewModal({ review = [], initialFilter = "incorrect", onClose, subjectTitle = "" }) {
  const [filter, setFilter] = useState(initialFilter);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const correctItems = review.filter((r) => r.isCorrect);
  const incorrectItems = review.filter((r) => !r.isCorrect);

  const displayedItems =
    filter === "correct" ? correctItems :
    filter === "incorrect" ? incorrectItems :
    review;

  return (
    <div className="review-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="review-modal-content" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="px-6 py-5 border-b border-line/80 bg-surface flex items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-soft text-brand text-mini font-bold mb-1.5">
              <FiBookOpen size={12} /> {subjectTitle || "Practice Test"} Review
            </div>
            <h2 className="text-xl md:text-2xl font-extrabold font-display text-ink tracking-tight">
              Review Your Answers
            </h2>
            <p className="text-xs md:text-sm text-ink-muted mt-0.5">
              Analyze where you excelled and review trap distractors to master every concept.
            </p>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full border border-line bg-surface-sunken hover:bg-surface text-ink-subtle hover:text-ink transition flex items-center justify-center flex-shrink-0 shadow-sm"
            aria-label="Close modal"
          >
            <FiX size={18} />
          </button>
        </div>

        {/* Segmented Filter Control */}
        <div className="px-6 py-3.5 border-b border-line/80 bg-surface-sunken/40 flex items-center justify-between gap-3">
          <div data-liquid="" data-panel=".review-modal-scroll" role="group" aria-label="Filter answers" className="lq-raised inline-flex p-1 rounded-xl bg-surface-sunken border border-line/80 gap-1 w-full sm:w-auto [--lq-radius:8px]">
            <button
              type="button"
              onClick={() => setFilter("incorrect")}
              aria-pressed={filter === "incorrect"}
              className={`flex-1 sm:flex-initial px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-2 ${
                filter === "incorrect"
                  ? "bg-surface text-critical shadow-sm border border-line/60"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-critical" />
              Mistakes ({incorrectItems.length})
            </button>

            <button
              type="button"
              onClick={() => setFilter("correct")}
              aria-pressed={filter === "correct"}
              className={`flex-1 sm:flex-initial px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-2 ${
                filter === "correct"
                  ? "bg-surface text-positive shadow-sm border border-line/60"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-positive" />
              Correct ({correctItems.length})
            </button>

            <button
              type="button"
              onClick={() => setFilter("all")}
              aria-pressed={filter === "all"}
              className={`flex-1 sm:flex-initial px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-2 ${
                filter === "all"
                  ? "bg-surface text-ink shadow-sm border border-line/60"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              All ({review.length})
            </button>
          </div>

          <span className="text-micro font-semibold text-ink-subtle hidden sm:block">
            {displayedItems.length} question{displayedItems.length === 1 ? "" : "s"} shown
          </span>
        </div>

        {/* Question List */}
        <div className="review-modal-scroll overflow-y-auto px-6 py-5 space-y-5 flex-1">
          {displayedItems.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-12 h-12 rounded-full bg-positive-soft text-positive mx-auto flex items-center justify-center mb-3">
                <FiCheckCircle size={24} />
              </div>
              <p className="text-base font-bold text-ink mb-1">
                {filter === "incorrect" ? "Zero mistakes found!" : "No questions in this section."}
              </p>
              <p className="text-xs text-ink-muted max-w-xs mx-auto">
                {filter === "incorrect"
                  ? "Outstanding job! You answered every question correctly in this test."
                  : "Switch tabs above to view other questions."}
              </p>
            </div>
          ) : (
            displayedItems.map((item, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-line bg-surface shadow-sm p-5 md:p-6 transition hover:border-line-strong space-y-4"
              >
                {/* Card Header */}
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-line/60">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-extrabold px-2.5 py-1 rounded-lg bg-surface-sunken border border-line text-ink font-mono">
                      Q{item.index || idx + 1}
                    </span>
                    <span className="text-xs font-semibold text-ink-muted truncate max-w-[200px] sm:max-w-xs">
                      {item.chapterTitle || item.subject}
                    </span>
                  </div>

                  {item.isCorrect ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-positive-soft text-positive border border-positive/30">
                      <FiCheckCircle size={14} /> Correct
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-critical-soft text-critical border border-critical/30">
                      <FiXCircle size={14} /> Incorrect
                    </span>
                  )}
                </div>

                {/* Question Stem */}
                <h4 className="text-base font-bold text-ink leading-snug">
                  {item.stem}
                </h4>

                {/* Answer Comparison */}
                <div className="space-y-2.5">
                  {!item.isCorrect ? (
                    <>
                      {/* What user selected */}
                      <div className="rounded-xl border border-critical/30 bg-critical-soft/30 p-3.5 space-y-2">
                        <div className="flex items-start gap-2.5">
                          <FiXCircle className="text-critical flex-shrink-0 mt-0.5" size={16} />
                          <div className="flex-1 min-w-0">
                            <p className="text-micro font-bold uppercase tracking-wide text-critical mb-0.5">
                              Your answer
                            </p>
                            <p className="text-sm font-semibold text-ink leading-snug line-through opacity-85">
                              {item.chosenText}
                            </p>
                          </div>
                        </div>

                        {/* Trap distractor note */}
                        {item.distractorNote && (
                          <div className="pt-2 border-t border-critical/20 flex items-start gap-2 text-xs text-ink-muted">
                            <FiAlertCircle size={14} className="text-caution flex-shrink-0 mt-0.5" />
                            <p className="leading-relaxed">
                              <strong className="text-ink font-semibold">Common Trap: </strong>
                              {item.distractorNote}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Correct answer */}
                      <div className="rounded-xl border border-positive/30 bg-positive-soft/30 p-3.5 flex items-start gap-2.5">
                        <FiCheckCircle className="text-positive flex-shrink-0 mt-0.5" size={16} />
                        <div className="flex-1 min-w-0">
                          <p className="text-micro font-bold uppercase tracking-wide text-positive mb-0.5">
                            Correct answer
                          </p>
                          <p className="text-sm font-bold text-ink leading-snug">
                            {item.correctText}
                          </p>
                        </div>
                      </div>
                    </>
                  ) : (
                    /* When user got it correct */
                    <div className="rounded-xl border border-positive/30 bg-positive-soft/20 p-3.5 flex items-start gap-2.5">
                      <FiCheckCircle className="text-positive flex-shrink-0 mt-0.5" size={16} />
                      <div className="flex-1 min-w-0">
                        <p className="text-micro font-bold uppercase tracking-wide text-positive mb-0.5">
                          You answered correctly
                        </p>
                        <p className="text-sm font-bold text-ink leading-snug">
                          {item.correctText}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Explanation Drawer */}
                {item.explanation && (
                  <div className="rounded-xl bg-surface-sunken/60 border border-line/70 p-4 space-y-2">
                    <p className="text-micro font-bold uppercase tracking-wider text-ink-subtle flex items-center gap-1.5">
                      <FiInfo size={12} className="text-brand" /> Detailed Explanation
                    </p>
                    <p className="text-sm text-ink-muted leading-relaxed">
                      {item.explanation}
                    </p>
                    {item.keyConcept && (
                      <div className="pt-2 flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-soft text-brand text-xs font-bold">
                          <FiZap size={11} /> {item.keyConcept}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-line/80 bg-surface flex items-center justify-between gap-4">
          <p className="text-xs text-ink-subtle hidden sm:block">
            Tip: Reviewing mistakes immediately after practice boosts long-term recall by up to 40%.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="btn-3d btn-3d-secondary text-xs py-2 px-5 ml-auto"
          >
            Done Reviewing
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Results Screen with Clickable Stat Cards ──────────────────────────────────
function ResultsScreen({ result, onRestart, subject }) {
  const [reviewFilter, setReviewFilter] = useState(null);

  if (!result) {
    return (
      <div className="dash kp kp-results is-solo" role="status">
        <div className="kp-empty"><span className="kp-spin" aria-hidden="true" /> Calculating your score…</div>
      </div>
    );
  }

  const { score, correctCount, totalQuestions, timeTakenMs, review = [] } = result;
  const wrong = totalQuestions - correctCount;
  const total = timeTakenMs ? Math.round(timeTakenMs / 1000) : null;

  return (
    <>
      <Results
        score={score}
        scoreLabel="Score"
        headline={score >= 80 ? "Excellent work!" : score >= 60 ? "Good effort!" : "Keep practising"}
        line={wrong ? `${subject}: review the ${wrong === 1 ? "one you missed" : `${wrong} you missed`} while the question is still fresh.` : `${subject}: every answer right.`}
        stats={[
          { label: "Correct", value: correctCount, tone: "good", onClick: () => setReviewFilter("correct") },
          { label: "To review", value: wrong, tone: "low", onClick: () => setReviewFilter("incorrect") },
          { label: "Time", value: total === null ? "—" : `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}` },
        ]}
        actions={(
          <>
            <button type="button" onClick={onRestart} className="kb-btn is-primary"><FiRotateCcw aria-hidden="true" /> Practise again</button>
            <button type="button" onClick={() => setReviewFilter("all")} className="kb-btn"><FiList aria-hidden="true" /> Review answers</button>
            <Link to="/practice" className="kb-btn"><FiArrowLeft aria-hidden="true" /> Studio</Link>
          </>
        )}
        side={review.length > 0 && (
          <section className="kb-card kp-side" aria-label="Question by question">
            <h2>Question by question</h2>
            <ol>
              {review.map((item, i) => (
                <li key={item.questionId || i} data-mark={item.isCorrect ? "right" : "wrong"}>
                  <button type="button" onClick={() => setReviewFilter(item.isCorrect ? "correct" : "incorrect")}>
                    <i aria-hidden="true">{item.isCorrect ? <FiCheck /> : <FiX />}</i>
                    <span><span className="sr-only">{item.isCorrect ? "Correct: " : "Missed: "}</span>{item.stem}</span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        )}
      />
      {reviewFilter && (
        <ReviewModal review={review} initialFilter={reviewFilter} onClose={() => setReviewFilter(null)} subjectTitle={subject} />
      )}
    </>
  );
}

// ── Session Picker with History ───────────────────────────────────────────────
function SessionPicker({ onStart, loading: starting }) {
  const selectedClass = getSelectedSchoolClass();
  const [subjects, setSubjects] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [loadingSubjects, setLoadingSubjects] = useState(true);

  const [subject, setSubject] = useState("");
  const [chapterNo, setChapterNo] = useState("");
  const [mode, setMode] = useState("practice");
  const [difficulty, setDifficulty] = useState("mixed");
  const [count, setCount] = useState(10);

  // Recent MCQ attempts history
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [historyReview, setHistoryReview] = useState(null);
  const [loadingReviewId, setLoadingReviewId] = useState(null);

  const loadSubjects = useCallback((cls = "10") => {
    setLoadingSubjects(true);
    fetchSubjects(cls)
      .then((d) => {
        const subs = d.subjects || [];
        setSubjects(subs);
        if (subs.length) {
          setSubject((curr) => {
            const exists = subs.some((s) => s.subject === curr);
            return exists ? curr : subs[0].subject;
          });
        } else {
          setSubject("");
        }
      })
      .catch(() => {
        setSubjects([]);
      })
      .finally(() => setLoadingSubjects(false));
  }, []);

  useEffect(() => {
    loadSubjects(selectedClass);
  }, [selectedClass, loadSubjects]);

  useEffect(() => {
    setLoadingHistory(true);
    getMcqHistory()
      .then((d) => setHistory(d.sessions || []))
      .catch(() => {})
      .finally(() => setLoadingHistory(false));
  }, []);

  useEffect(() => {
    if (!subject) return;
    setChapterNo("");
    setChapters([]);
    fetchChapters(subject, selectedClass)
      .then((d) => setChapters(d.chapters || []))
      .catch(() => {});
  }, [subject, selectedClass]);

  const handleStart = () => {
    if (!subject) return;
    onStart({
      class: selectedClass,
      subject,
      chapterNo: chapterNo || undefined,
      mode,
      difficulty,
      count,
    });
  };

  const handleOpenPastReview = async (pastSessionId) => {
    setLoadingReviewId(pastSessionId);
    try {
      const data = await getMcqResult(pastSessionId);
      if (data?.session?.review) {
        setHistoryReview(data.session);
      }
    } catch {
      alert("Could not load past review details.");
    } finally {
      setLoadingReviewId(null);
    }
  };

  const selectedSubjectInfo = subjects.find((s) => s.subject === subject);
  const chapterTitle = chapters.find((c) => String(c.chapterNo) === String(chapterNo))?.chapterTitle;

  return (
    <>
      <PracticeSetup
        title="MCQ"
        accent="Practice."
        subtitle="One question at a time, with instant feedback and mistake review."
        subjects={subjects.map((s) => ({ name: s.subject, hint: `${s.questionCount} questions` }))}
        subject={subject}
        onSubject={setSubject}
        loadingSubjects={loadingSubjects}
        onReload={() => loadSubjects(selectedClass)}
        chapters={chapters.map((c) => ({ ...c, hint: `${c.questionCount} questions` }))}
        chapter={chapterNo}
        onChapter={setChapterNo}
        allHint={`${selectedSubjectInfo?.questionCount ?? "?"} questions`}
        summary={`${chapterTitle || "All chapters"} · ${mode === "test" ? "Exam" : "Practice"} · ${difficulty} · up to ${count} questions`}
        startLabel={`Start ${count} questions`}
        startIcon={FiZap}
        onStart={handleStart}
        starting={starting}
        history={{
          title: "Recent attempts",
          loading: loadingHistory,
          empty: "Your scores and answer reviews appear here after your first attempt.",
          openingId: loadingReviewId,
          onOpen: handleOpenPastReview,
          items: history.slice(0, 20).map((h) => ({
            id: h._id,
            subject: h.subject,
            score: h.score ?? 0,
            date: h.completedAt,
            detail: [h.totalQuestions ? `${h.correctCount}/${h.totalQuestions} correct` : null, h.chapterNo ? `Ch ${h.chapterNo}` : null].filter(Boolean).join(" · "),
          })),
        }}
      >
        <Choice
          label="Mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: "practice", label: "Practice", hint: "Answers explained as you go", icon: FiBookOpen },
            { value: "test", label: "Exam", hint: "Results only at the end", icon: FiClock },
          ]}
        />
        <div className="kp-options is-two">
          <Choice label="Difficulty" value={difficulty} onChange={setDifficulty} options={["mixed", "easy", "medium", "hard"].map((d) => ({ value: d, label: d[0].toUpperCase() + d.slice(1) }))} />
          <Choice label="Questions" value={count} onChange={setCount} options={COUNT_OPTIONS.map((n) => ({ value: n, label: String(n) }))} />
        </div>
      </PracticeSetup>

      {historyReview && (
        <ReviewModal review={historyReview.review || []} initialFilter="all" onClose={() => setHistoryReview(null)} subjectTitle={historyReview.subject} />
      )}
    </>
  );
}

// ── Question screen ──────────────────────────────────────────────────────────
function QuestionScreen({
  question, questionIndex, totalQuestions, sessionId, mode, subject, savedAnswer, marks, direction,
  onAnswerRecord, onAdvance, onPrevious, onComplete, onQuit,
}) {
  const [choice, setChoice] = useState({ index: questionIndex, option: null });
  const [submitting, setSubmitting] = useState(false);
  const [streak, setStreak] = useState(0);
  const [shake, setShake] = useState(false);
  const startTimeRef = useRef(Date.now());

  // An answered question shows what was chosen; a fresh one starts empty.
  const selected = savedAnswer ? savedAnswer.chosenIndex : choice.index === questionIndex ? choice.option : null;
  const answered = Boolean(savedAnswer);
  // Exam mode keeps the answers to itself until the end.
  const feedback = mode === "practice" ? savedAnswer?.feedback ?? null : null;
  const isLast = questionIndex + 1 >= totalQuestions;
  const pick = (option) => !answered && setChoice({ index: questionIndex, option });

  useEffect(() => {
    startTimeRef.current = Date.now();
    setShake(false);
  }, [questionIndex]);

  const handleSubmit = async () => {
    if (selected === null || submitting || answered) return;
    setSubmitting(true);
    try {
      const result = await submitMcqAnswer(sessionId, {
        questionIndex,
        shuffleSeed: question.shuffleSeed,
        chosenShuffledIndex: selected,
        responseMs: Date.now() - startTimeRef.current,
      });
      onAnswerRecord({ index: questionIndex, chosenIndex: selected, feedback: result.feedback, isCorrect: result.feedback?.isCorrect, nextQuestion: result.nextQuestion });
      if (mode !== "practice") {
        if (result.isLast || isLast) onComplete();
        else onAdvance();
        return;
      }
      haptic(result.feedback?.isCorrect ? "success" : "warning");
      if (result.feedback.isCorrect) setStreak((n) => n + 1);
      else {
        setStreak(0);
        setShake(true);
        setTimeout(() => setShake(false), 500);
      }
    } catch (err) {
      console.error(err);
      alert(err.message || "That answer didn’t send. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  // Keyboard: 1-4 choose, Enter confirms then moves on, arrows move.
  useEffect(() => {
    const handler = (e) => {
      if (document.querySelector('[role="dialog"]')) return;
      const confirmKey = e.key === "Enter" || e.key === " ";
      // A focused button keeps its own Enter, except the chosen option, which confirms.
      if (confirmKey && e.target.closest?.("button, a") && !e.target.closest('.kp-option[aria-pressed="true"]')) return;
      if (e.key === "ArrowLeft" && questionIndex > 0) { e.preventDefault(); onPrevious(); return; }
      if (answered) {
        if (confirmKey || e.key === "ArrowRight") { e.preventDefault(); onAdvance(); }
        return;
      }
      const option = ["1", "2", "3", "4"].indexOf(e.key);
      if (option !== -1 && option < question.options.length) { e.preventDefault(); pick(option); }
      else if (confirmKey && selected !== null) { e.preventDefault(); handleSubmit(); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  });

  const getOptionState = (i) => {
    if (!feedback) return selected === i ? (answered ? "chosen" : "selected") : answered ? "locked" : null;
    const originalI = question.shuffleSeed ? question.shuffleSeed[i] : i;
    if (originalI === feedback.correctIndex) return i === selected ? "correct" : "correct-unselected";
    return i === selected ? "incorrect" : "locked";
  };

  const diffLabel = DIFF_LABELS[question.difficulty] || "";

  return (
    <div className="kp-session">
      <SessionBar
        subject={subject || question.subject}
        detail={[question.chapterTitle, question.topicTitle].filter(Boolean).join(" · ")}
        index={questionIndex}
        total={totalQuestions}
        marks={marks}
        onQuit={onQuit}
        quitText={mode === "test" ? "Your exam stops here and is not scored." : "Answers so far are kept, but this set stops here."}
      >
        <AnimatePresence mode="wait">{streak >= 2 && <StreakBadge key={streak} streak={streak} />}</AnimatePresence>
        {mode === "test" && <span className="kp-tag">Exam</span>}
      </SessionBar>

      <div className="kp-stage">
        <AnimatePresence mode="wait" custom={direction}>
          <Motion.div key={`${sessionId}-${questionIndex}`} className="kp-quiz" custom={direction} variants={cardVariants} initial="enter" animate="center" exit="exit">
            <div className={`kb-card kp-question${shake ? " mcq-shake" : ""}`}>
              {(diffLabel || question.source) && (
                <div className="kp-tags">
                  {diffLabel && <span className={`kp-tag is-${diffLabel.toLowerCase()}`}>{diffLabel}</span>}
                  {question.source && <span className="kp-tag is-board" title="This question was set in an official CBSE paper">{question.source}</span>}
                </div>
              )}
              <h1>{question.stem}</h1>
            </div>
            <div className="kp-answers" role="group" aria-label="Answers">
              {question.options.map((option, i) => (
                <OptionCard key={i} letter={LETTERS[i]} text={option.text} state={getOptionState(i)} onClick={() => pick(i)} locked={answered} />
              ))}
            </div>
            {feedback && <ExplanationPanel feedback={feedback} shuffleSeed={question.shuffleSeed} />}
          </Motion.div>
        </AnimatePresence>
      </div>

      <footer className="kp-dock">
        <button type="button" className="kb-btn" onClick={onPrevious} disabled={questionIndex === 0} aria-label="Previous question">
          <FiArrowLeft aria-hidden="true" /> Back
        </button>
        <p>
          {answered ? <><kbd>Enter</kbd> to continue</> : <><kbd>1</kbd>–<kbd>{question.options.length}</kbd> to choose, <kbd>Enter</kbd> to confirm</>}
        </p>
        {answered ? (
          <button type="button" className="kb-btn is-primary" onClick={onAdvance}>
            {isLast ? "See results" : "Next question"} <FiArrowRight aria-hidden="true" />
          </button>
        ) : (
          <button type="button" className="kb-btn is-primary" onClick={handleSubmit} disabled={selected === null || submitting}>
            {submitting ? "Checking…" : "Confirm answer"}
          </button>
        )}
      </footer>
    </div>
  );
}

// ── Main Page Component ───────────────────────────────────────────────────────
export default function McqPractice() {
  const navigate = useNavigate();
  const [phase, setPhase] = useState("setup"); // setup | active | results
  const [sessionId, setSessionId] = useState(null);

  // Array of questions and answers for bi-directional navigation
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(1); // 1 = next, -1 = prev

  const [totalQuestions, setTotalQuestions] = useState(0);
  const [sessionConfig, setSessionConfig] = useState({});
  const [starting, setStarting] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!hasAuth()) { navigate("/login", { replace: true }); }
  }, [navigate]);

  // Fetch real session result from server when entering results screen
  useEffect(() => {
    if (phase === "results" && sessionId) {
      getMcqResult(sessionId)
        .then((data) => {
          if (data?.session) {
            setResult(data.session);
          }
        })
        .catch(() => {});
    }
  }, [phase, sessionId]);

  const handleStart = async (config) => {
    setStarting(true);
    try {
      const data = await startMcqSession({ schoolClass: config.class || getSelectedSchoolClass(), ...config });
      setSessionId(data.sessionId);
      setQuestions([data.question]);
      setAnswers([]);
      setCurrentIndex(0);
      setDirection(1);
      setTotalQuestions(data.totalQuestions);
      setSessionConfig(config);
      setPhase("active");
    } catch (err) {
      alert(err.message || "Could not start session. Please try again.");
    } finally {
      setStarting(false);
    }
  };

  const handleAnswerRecord = ({ index, chosenIndex, feedback, isCorrect, nextQuestion }) => {
    setAnswers((prev) => {
      const copy = [...prev];
      copy[index] = { chosenIndex, feedback, isCorrect };
      return copy;
    });
    if (nextQuestion) {
      setQuestions((prev) => {
        const copy = [...prev];
        copy[index + 1] = nextQuestion;
        return copy;
      });
    }
  };

  const showResults = () => {
    setResult(null);
    setPhase("results");
  };

  const handleAdvance = () => {
    setDirection(1);
    if (currentIndex + 1 >= totalQuestions) showResults();
    else setCurrentIndex((i) => i + 1);
  };

  const handlePrevious = () => {
    if (currentIndex > 0) {
      setDirection(-1);
      setCurrentIndex((i) => i - 1);
    }
  };

  const handleRestart = () => {
    setPhase("setup");
    setSessionId(null);
    setQuestions([]);
    setAnswers([]);
    setCurrentIndex(0);
    setDirection(1);
    setTotalQuestions(0);
    setResult(null);
  };

  const currentQuestion = questions[currentIndex];
  const savedAnswer = answers[currentIndex];

  return (
    <>
      <Helmet>
        <title>MCQ Practice | Kanthast School</title>
        <meta name="robots" content="noindex, follow" />
      </Helmet>

      {phase === "setup" && <SessionPicker onStart={handleStart} loading={starting} />}

      {phase === "active" && currentQuestion && (
        <QuestionScreen
          question={currentQuestion}
          questionIndex={currentIndex}
          totalQuestions={totalQuestions}
          sessionId={sessionId}
          mode={sessionConfig.mode || "practice"}
          subject={sessionConfig.subject || ""}
          savedAnswer={savedAnswer}
          marks={Array.from({ length: totalQuestions }, (_, n) => (!answers[n] ? "" : sessionConfig.mode === "test" ? "done" : answers[n].isCorrect ? "right" : "wrong"))}
          direction={direction}
          onAnswerRecord={handleAnswerRecord}
          onAdvance={handleAdvance}
          onPrevious={handlePrevious}
          onComplete={showResults}
          onQuit={handleRestart}
        />
      )}

      {phase === "results" && <ResultsScreen result={result} subject={sessionConfig.subject || ""} onRestart={handleRestart} />}
    </>
  );
}
