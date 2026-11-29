import { useEffect, useState } from "react";
// eslint-disable-next-line no-unused-vars
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  FaCheckCircle,
  FaExclamationCircle,
  FaRedo,
  FaTimes,
  FaLightbulb,
} from "react-icons/fa";

const LETTERS = ["A", "B", "C", "D"];
const AUTO_DISMISS_SEC = 5;

function VideoMcqCard({ mcq, onClose, onRewatch }) {
  const reduce = useReducedMotion();
  const [selected, setSelected] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(AUTO_DISMISS_SEC);

  const isCorrect = submitted && selected === mcq.correctIndex;
  const isWrong = submitted && selected !== mcq.correctIndex;

  // Live 5-second auto-dismiss timer ONLY when answer is correct
  useEffect(() => {
    if (!isCorrect) return undefined;

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const timeout = setTimeout(() => {
      onClose?.();
    }, AUTO_DISMISS_SEC * 1000);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [isCorrect, onClose]);

  // Escape closes popup manually at any time
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <motion.div
      key="video-mcq-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0 : 0.22 }}
      className="absolute inset-0 z-[45] flex items-center justify-center bg-slate-950/75 p-3 sm:p-5 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="video-mcq-heading"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <motion.div
        key={isWrong ? "wrong-shake" : "card"}
        initial={reduce ? { opacity: 1 } : { opacity: 0, scale: 0.94, y: 14 }}
        animate={
          isWrong && !reduce
            ? { opacity: 1, scale: 1, y: 0, x: [0, -8, 8, -5, 5, 0] }
            : { opacity: 1, scale: 1, y: 0, x: 0 }
        }
        exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 10 }}
        transition={{
          duration: isWrong ? 0.36 : 0.28,
          ease: [0.22, 1, 0.36, 1],
        }}
        className="relative max-h-[92%] w-full max-w-lg overflow-y-auto rounded-sheet border border-white/15 bg-surface p-4 sm:p-6 text-ink shadow-e5"
      >
        {/* Header + Manual X Close */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-brand">
              <span className="h-2 w-2 rounded-full bg-brand animate-pulse" />
              Quick Concept Check
            </div>
            <p className="mt-1.5 truncate text-xs font-medium text-ink-muted">
              Topic: {mcq.topicLabel}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close quiz popup"
            onClick={onClose}
            className="flex min-h-touch min-w-touch shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink"
          >
            <FaTimes className="h-4 w-4" />
          </button>
        </div>

        {/* Question Stem */}
        <h3
          id="video-mcq-heading"
          className="mt-3 text-sm sm:text-base font-bold leading-snug text-ink"
        >
          {mcq.stem}
        </h3>

        {/* Interactive Options */}
        <div className="mt-4 space-y-2">
          {mcq.options.map((opt, idx) => {
            const isChosen = selected === idx;
            const isOptionCorrect = idx === mcq.correctIndex;

            let stateClasses =
              "border-line bg-surface-sunken/70 hover:border-brand/50 hover:bg-surface";
            let badgeClasses = "bg-surface text-ink-muted border-line";

            if (!submitted && isChosen) {
              stateClasses = "border-brand bg-brand/10 ring-1 ring-brand";
              badgeClasses = "bg-brand text-brand-fg border-brand";
            } else if (submitted && isOptionCorrect) {
              stateClasses =
                "border-emerald-500 bg-emerald-500/12 ring-1 ring-emerald-500";
              badgeClasses = "bg-emerald-600 text-white border-emerald-600";
            } else if (submitted && isChosen && !isOptionCorrect) {
              stateClasses =
                "border-rose-500 bg-rose-500/12 ring-1 ring-rose-500";
              badgeClasses = "bg-rose-600 text-white border-rose-600";
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={submitted}
                onClick={() => setSelected(idx)}
                className={`flex min-h-touch w-full items-center gap-3 rounded-control border px-3.5 py-2.5 text-left text-xs sm:text-sm font-medium transition-all ${stateClasses} ${
                  submitted ? "cursor-default" : "active:scale-[0.99]"
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-bold ${badgeClasses}`}
                >
                  {LETTERS[idx]}
                </span>
                <span className="flex-1 leading-snug text-ink">{opt}</span>
              </button>
            );
          })}
        </div>

        {/* Submit Button before evaluation */}
        {!submitted && (
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              disabled={selected === null}
              onClick={() => setSubmitted(true)}
              className="btn-primary min-h-touch w-full sm:w-auto px-6 font-bold disabled:cursor-not-allowed disabled:opacity-50"
            >
              Submit Answer
            </button>
          </div>
        )}

        {/* CORRECT FEEDBACK: Live 5s Countdown + Animated Loader */}
        {isCorrect && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 overflow-hidden rounded-card border border-emerald-500/35 bg-emerald-500/10"
          >
            <div className="p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                  <FaCheckCircle className="h-4 w-4 shrink-0" />
                  <span className="text-sm font-bold">
                    Correct! Great grasp of this concept.
                  </span>
                </div>
                <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                  Closing in {secondsLeft}s
                </span>
              </div>
              {mcq.explanation && (
                <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                  {mcq.explanation}
                </p>
              )}
            </div>
            {/* Live 5-second countdown progress loader */}
            <div className="h-1.5 w-full bg-emerald-500/20">
              <motion.div
                initial={{ width: "100%" }}
                animate={{ width: "0%" }}
                transition={{
                  duration: AUTO_DISMISS_SEC,
                  ease: "linear",
                }}
                className="h-full bg-emerald-500"
              />
            </div>
          </motion.div>
        )}

        {/* WRONG FEEDBACK: Persistent + Rewatch Recommendation */}
        {isWrong && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 rounded-card border border-rose-500/35 bg-rose-500/10 p-3.5"
          >
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
              <FaExclamationCircle className="h-4 w-4 shrink-0" />
              <span className="text-sm font-bold">
                Your answer was wrong.
              </span>
            </div>
            {mcq.explanation && (
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                {mcq.explanation}
              </p>
            )}

            <div className="mt-3 flex items-start gap-2 rounded-control border border-line bg-surface/90 p-2.5 text-xs text-ink">
              <FaLightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
              <span>
                We recommend watching this lecture again from the beginning to
                solidify this concept.
              </span>
            </div>

            <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                className="btn-secondary min-h-touch px-4 text-xs font-semibold"
              >
                No, I&apos;m good
              </button>
              <button
                type="button"
                onClick={onRewatch}
                className="btn-primary min-h-touch inline-flex items-center justify-center gap-1.5 px-4 text-xs font-bold"
              >
                <FaRedo className="h-3 w-3" />
                Yes, watch again
              </button>
            </div>
          </motion.div>
        )}
      </motion.div>
    </motion.div>
  );
}

export default function VideoMcqCheckpoint({ open, mcq, onClose, onRewatch }) {
  if (!mcq) return null;
  return (
    <AnimatePresence>
      {open ? (
        <VideoMcqCard
          key={mcq.stem}
          mcq={mcq}
          onClose={onClose}
          onRewatch={onRewatch}
        />
      ) : null}
    </AnimatePresence>
  );
}
