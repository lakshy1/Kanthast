import { useEffect, useState } from "react";
// eslint-disable-next-line no-unused-vars
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  FaBookOpen,
  FaCheck,
  FaCheckCircle,
  FaCopy,
  FaExclamationCircle,
  FaLightbulb,
  FaPlay,
  FaRedo,
  FaTimes,
} from "react-icons/fa";
import { getLessonNotesAndMcqs } from "../../data/lessonNotesAndMcqs";

const LETTERS = ["A", "B", "C", "D"];

function NotesContent({ lecture, moduleName, sectionName, onWatchVideo, onClose }) {
  const reduce = useReducedMotion();
  const data = getLessonNotesAndMcqs({
    videoId: lecture.videoId,
    title: lecture.title,
    section: sectionName,
    module: moduleName,
  });

  const [tab, setTab] = useState("notes"); // "notes" | "mcq"
  const [copied, setCopied] = useState(false);
  const [checkedPoints, setCheckedPoints] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem(`kanthastNotesChecked:${lecture.videoId}`) || "[]"
      );
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  // MCQ state: map of qIdx -> chosen option index
  const [answers, setAnswers] = useState({});
  const [submittedMap, setSubmittedMap] = useState({});

  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        `kanthastNotesChecked:${lecture.videoId}`,
        JSON.stringify(checkedPoints)
      );
    } catch {
      // ignore storage errors
    }
  }, [checkedPoints, lecture.videoId]);

  const togglePoint = (idx) => {
    setCheckedPoints((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const handleCopy = async () => {
    const text = [
      `${data.title}${data.chapter ? ` — ${data.chapter}` : ""}`,
      "",
      "Key Points:",
      ...data.keyPoints.map((pt, i) => `${i + 1}. ${pt}`),
      data.boardTip ? `\nBoard Tip: ${data.boardTip}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  const answeredCount = Object.keys(submittedMap).length;
  const correctCount = data.mcqs.reduce((acc, q, i) => {
    return submittedMap[i] && answers[i] === q.correctIndex ? acc + 1 : acc;
  }, 0);

  const resetQuiz = () => {
    setAnswers({});
    setSubmittedMap({});
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0 : 0.2 }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 p-0 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lesson-notes-title"
      onClick={onClose}
    >
      <motion.div
        initial={reduce ? { opacity: 1 } : { opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.97 }}
        transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-sheet sm:rounded-sheet border border-line bg-surface text-ink shadow-e5"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-brand">
                <FaBookOpen className="h-3 w-3" />
                Lesson Notes & Practice
              </span>
              {data.subject && (
                <span className="text-xs font-medium text-ink-muted">
                  {data.subject}
                  {data.chapter ? ` · ${data.chapter}` : ""}
                </span>
              )}
            </div>
            <h2
              id="lesson-notes-title"
              className="mt-1.5 font-display text-lg sm:text-xl font-bold leading-snug text-ink"
            >
              {data.title}
            </h2>
          </div>

          <button
            type="button"
            aria-label="Close lesson notes"
            onClick={onClose}
            className="flex min-h-touch min-w-touch shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink"
          >
            <FaTimes className="h-4 w-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="flex items-center gap-2 border-b border-line bg-surface-sunken/60 px-5 py-2.5 sm:px-6">
          <button
            type="button"
            onClick={() => setTab("notes")}
            className={`min-h-touch rounded-control px-4 text-xs sm:text-sm font-bold transition-all ${
              tab === "notes"
                ? "bg-brand text-brand-fg shadow-e1"
                : "text-ink-muted hover:bg-surface hover:text-ink"
            }`}
          >
            Key Points ({data.keyPoints.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("mcq")}
            className={`min-h-touch inline-flex items-center gap-2 rounded-control px-4 text-xs sm:text-sm font-bold transition-all ${
              tab === "mcq"
                ? "bg-brand text-brand-fg shadow-e1"
                : "text-ink-muted hover:bg-surface hover:text-ink"
            }`}
          >
            <span>Practice MCQ ({data.mcqs.length})</span>
            {answeredCount > 0 && (
              <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] tabular-nums">
                {correctCount}/{data.mcqs.length}
              </span>
            )}
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
          {tab === "notes" ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-ink-muted">
                  Tap any point to mark it revised ({checkedPoints.length}/{data.keyPoints.length})
                </p>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex min-h-touch items-center gap-1.5 rounded-control border border-line bg-surface-sunken px-3 text-xs font-semibold text-ink hover:bg-surface transition"
                >
                  {copied ? (
                    <>
                      <FaCheck className="h-3 w-3 text-positive" />
                      Copied
                    </>
                  ) : (
                    <>
                      <FaCopy className="h-3 w-3" />
                      Copy Notes
                    </>
                  )}
                </button>
              </div>

              <ul className="space-y-2.5">
                {data.keyPoints.map((point, idx) => {
                  const done = checkedPoints.includes(idx);
                  return (
                    <li key={idx}>
                      <button
                        type="button"
                        onClick={() => togglePoint(idx)}
                        className={`flex min-h-touch w-full items-start gap-3 rounded-card border p-3.5 text-left transition-all ${
                          done
                            ? "border-positive/40 bg-positive-soft/40"
                            : "border-line bg-surface-sunken/60 hover:border-brand/40 hover:bg-surface"
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                            done
                              ? "bg-positive text-white"
                              : "bg-brand-soft text-brand"
                          }`}
                        >
                          {done ? <FaCheck className="h-3 w-3" /> : idx + 1}
                        </span>
                        <span
                          className={`flex-1 text-sm leading-relaxed ${
                            done ? "text-ink-muted line-through" : "text-ink"
                          }`}
                        >
                          {point}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              {data.boardTip && (
                <div className="flex items-start gap-3 rounded-card border border-amber-500/35 bg-amber-500/10 p-4">
                  <FaLightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                      Board / Exam Tip
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-ink">
                      {data.boardTip}
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {data.mcqs.map((q, qIdx) => {
                const chosen = answers[qIdx];
                const isSubmitted = Boolean(submittedMap[qIdx]);
                const isCorrect = isSubmitted && chosen === q.correctIndex;

                return (
                  <div
                    key={qIdx}
                    className="rounded-card border border-line bg-surface-sunken/50 p-4 sm:p-5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-brand">
                        Question {qIdx + 1} of {data.mcqs.length}
                      </span>
                      {isSubmitted && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            isCorrect
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                          }`}
                        >
                          {isCorrect ? (
                            <>
                              <FaCheckCircle className="h-3 w-3" /> Correct
                            </>
                          ) : (
                            <>
                              <FaExclamationCircle className="h-3 w-3" /> Incorrect
                            </>
                          )}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-2 text-sm sm:text-base font-bold leading-snug text-ink">
                      {q.stem}
                    </h3>

                    <div className="mt-3 space-y-2">
                      {q.options.map((opt, optIdx) => {
                        const isChosen = chosen === optIdx;
                        const isRightOpt = optIdx === q.correctIndex;
                        let style =
                          "border-line bg-surface hover:border-brand/50";
                        let badge = "bg-surface-sunken text-ink-muted border-line";

                        if (!isSubmitted && isChosen) {
                          style = "border-brand bg-brand/10 ring-1 ring-brand";
                          badge = "bg-brand text-brand-fg border-brand";
                        } else if (isSubmitted && isRightOpt) {
                          style =
                            "border-emerald-500 bg-emerald-500/12 ring-1 ring-emerald-500";
                          badge = "bg-emerald-600 text-white border-emerald-600";
                        } else if (isSubmitted && isChosen && !isRightOpt) {
                          style =
                            "border-rose-500 bg-rose-500/12 ring-1 ring-rose-500";
                          badge = "bg-rose-600 text-white border-rose-600";
                        }

                        return (
                          <button
                            key={optIdx}
                            type="button"
                            disabled={isSubmitted}
                            onClick={() =>
                              setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                            }
                            className={`flex min-h-touch w-full items-center gap-3 rounded-control border px-3.5 py-2.5 text-left text-xs sm:text-sm font-medium transition-all ${style}`}
                          >
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-bold ${badge}`}
                            >
                              {LETTERS[optIdx]}
                            </span>
                            <span className="flex-1 leading-snug text-ink">
                              {opt}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {!isSubmitted ? (
                      <div className="mt-3 flex justify-end">
                        <button
                          type="button"
                          disabled={chosen === undefined}
                          onClick={() =>
                            setSubmittedMap((prev) => ({ ...prev, [qIdx]: true }))
                          }
                          className="btn-primary min-h-touch px-5 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Check Answer
                        </button>
                      </div>
                    ) : (
                      q.explanation && (
                        <p className="mt-3 rounded-control border border-line bg-surface p-3 text-xs leading-relaxed text-ink-muted">
                          {q.explanation}
                        </p>
                      )
                    )}
                  </div>
                );
              })}

              {answeredCount > 0 && (
                <div className="flex items-center justify-between rounded-card border border-line bg-surface-sunken px-4 py-3">
                  <span className="text-xs sm:text-sm font-semibold text-ink">
                    Topic Quiz Score:{" "}
                    <span className="text-brand font-bold">
                      {correctCount} / {data.mcqs.length}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={resetQuiz}
                    className="inline-flex min-h-touch items-center gap-1.5 rounded-control border border-line bg-surface px-3 text-xs font-semibold text-ink hover:bg-surface-sunken"
                  >
                    <FaRedo className="h-3 w-3" />
                    Retry
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-sunken/70 px-5 py-3.5 sm:px-6 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          {tab === "notes" ? (
            <button
              type="button"
              onClick={() => setTab("mcq")}
              className="btn-secondary min-h-touch px-4 text-xs font-bold"
            >
              Practice {data.mcqs.length} Topic MCQs →
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setTab("notes")}
              className="btn-secondary min-h-touch px-4 text-xs font-bold"
            >
              ← Back to Key Points
            </button>
          )}

          {onWatchVideo && (
            <button
              type="button"
              onClick={onWatchVideo}
              className="btn-primary min-h-touch inline-flex items-center gap-2 px-5 text-xs font-bold"
            >
              <FaPlay className="h-3 w-3" />
              Watch Video
            </button>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function LessonNotesModal({
  open,
  lecture,
  moduleName,
  sectionName,
  onWatchVideo,
  onClose,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && lecture ? (
        <NotesContent
          key={lecture.videoId || lecture.title}
          lecture={lecture}
          moduleName={moduleName}
          sectionName={sectionName}
          onWatchVideo={onWatchVideo}
          onClose={onClose}
        />
      ) : null}
    </AnimatePresence>
  );
}
