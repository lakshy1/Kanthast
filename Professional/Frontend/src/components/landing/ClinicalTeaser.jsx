import { useState } from "react";
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { FaCheck, FaXmark, FaStethoscope, FaHeartPulse } from "react-icons/fa6";

const CASES = {
  anatomy: {
    id: "anatomy",
    tab: "Anatomy · Upper Limb",
    question: "Which nerve is most commonly injured in a fracture of the surgical neck of the humerus?",
    options: ["Radial nerve", "Axillary nerve", "Ulnar nerve"],
    correct: 1,
    explanation:
      "The axillary nerve winds around the surgical neck of the humerus with the posterior circumflex humeral artery, causing deltoid paralysis (loss of 15°–90° abduction).",
  },
  cardio: {
    id: "cardio",
    tab: "Physiology · Cardiac",
    question: "Which event directly produces the first heart sound (S1) at the onset of ventricular systole?",
    options: ["Semilunar valve closure", "AV valve closure", "Rapid ventricular filling"],
    correct: 1,
    explanation:
      "S1 is caused by closure of the mitral and tricuspid (AV) valves as ventricular pressure rises above atrial pressure.",
  },
};

export default function ClinicalTeaser() {
  const [activeTab, setActiveTab] = useState("anatomy");
  const [selected, setSelected] = useState(null);
  const [abductionDeg, setAbductionDeg] = useState(45);
  const [bpm, setBpm] = useState(75);
  const reduce = useReducedMotion();

  const item = CASES[activeTab];
  const isCorrect = selected === item.correct;
  const beatDuration = 60 / bpm;

  const activeMuscle =
    abductionDeg <= 15
      ? "Supraspinatus (0°–15°)"
      : abductionDeg <= 90
      ? "Deltoid · Axillary nerve (15°–90°)"
      : "Trapezius & Serratus (>90°)";
  const isDeltoidZone = abductionDeg > 15 && abductionDeg <= 90;

  const switchTab = (next) => {
    setActiveTab(next);
    setSelected(null);
  };

  return (
    <section aria-labelledby="clinical-teaser-heading" className="border-t border-line bg-surface-sunken py-20 md:py-24">
      <div className="site-container">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="kx-eyebrow">Interactive Preview</p>
            <h2 id="clinical-teaser-heading" className="mt-2 text-3xl font-bold tracking-tight text-ink md:text-4xl">
              Test one high-yield concept.
            </h2>
            <p className="mt-2 text-base text-ink-muted">
              Explore the interactive model, then answer one NEET-PG / USMLE style question.
            </p>
          </div>

          <div className="inline-flex rounded-full border border-line bg-surface p-1" role="tablist" aria-label="Clinical preview topic">
            {Object.values(CASES).map((c) => (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={activeTab === c.id}
                onClick={() => switchTab(c.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === c.id ? "bg-brand text-white" : "text-ink-muted hover:text-ink"
                }`}
              >
                {c.tab}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 rounded-2xl border border-line bg-surface p-6 shadow-sm md:p-8">
          {activeTab === "anatomy" ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface-sunken px-4 py-3.5">
              <div className="flex items-center gap-3">
                <span
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                    isDeltoidZone ? "bg-brand text-white" : "bg-brand-soft text-brand"
                  }`}
                  aria-hidden="true"
                >
                  <FaStethoscope />
                </span>
                <div className="text-sm">
                  <div className="font-semibold text-ink">
                    Abduction: <span className="tabular-nums">{abductionDeg}°</span> →{" "}
                    <span className={isDeltoidZone ? "text-brand" : "text-ink-muted"}>{activeMuscle}</span>
                  </div>
                  <div className="text-xs text-ink-muted">Shoulder abduction biomechanics · Drag to inspect</div>
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-ink-muted">
                <span>0°</span>
                <input
                  type="range"
                  min={0}
                  max={120}
                  step={15}
                  value={abductionDeg}
                  onChange={(e) => setAbductionDeg(Number(e.target.value))}
                  aria-label="Adjust shoulder abduction angle"
                  className="accent-brand cursor-pointer"
                />
                <span>120°</span>
              </label>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface-sunken px-4 py-3.5">
              <div className="flex items-center gap-3">
                <motion.span
                  animate={reduce ? undefined : { scale: [1, 1.15, 1] }}
                  transition={{ duration: beatDuration, repeat: Infinity, ease: "easeInOut" }}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-rose-500/15 text-rose-600"
                  aria-hidden="true"
                >
                  <FaHeartPulse />
                </motion.span>
                <div className="text-sm">
                  <div className="font-semibold text-ink">
                    Heart Rate: <span className="tabular-nums text-rose-600">{bpm} BPM</span> · Cycle{" "}
                    <span className="tabular-nums">{(60 / bpm).toFixed(2)}s</span>
                  </div>
                  <div className="text-xs text-ink-muted">Cardiac cycle timing · Drag to adjust rate</div>
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-ink-muted">
                <span>60</span>
                <input
                  type="range"
                  min={60}
                  max={140}
                  step={5}
                  value={bpm}
                  onChange={(e) => setBpm(Number(e.target.value))}
                  aria-label="Adjust heart rate BPM"
                  className="accent-rose-600 cursor-pointer"
                />
                <span>140</span>
              </label>
            </div>
          )}

          <h3 className="mt-5 text-lg font-semibold text-ink md:text-xl">{item.question}</h3>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {item.options.map((opt, idx) => {
              const picked = selected === idx;
              const right = idx === item.correct;
              let stateClass = "border-line bg-surface hover:border-brand/50";
              if (selected !== null) {
                if (right) stateClass = "border-emerald-500/70 bg-emerald-500/10 text-ink";
                else if (picked) stateClass = "border-rose-500/70 bg-rose-500/10 text-ink";
                else stateClass = "border-line bg-surface opacity-60";
              }

              return (
                <motion.button
                  key={opt}
                  type="button"
                  onClick={() => setSelected(idx)}
                  whileHover={reduce ? undefined : { y: -1 }}
                  whileTap={reduce ? undefined : { scale: 0.98 }}
                  transition={{ type: "spring", stiffness: 420, damping: 28 }}
                  className={`flex items-center justify-between rounded-xl border px-4 py-3.5 text-left text-sm font-semibold transition-colors ${stateClass}`}
                >
                  <span>{opt}</span>
                  {selected !== null && right && <FaCheck className="text-emerald-600" aria-hidden="true" />}
                  {selected !== null && picked && !right && <FaXmark className="text-rose-600" aria-hidden="true" />}
                </motion.button>
              );
            })}
          </div>

          <AnimatePresence>
            {selected !== null && (
              <motion.div
                initial={reduce ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0 }}
                transition={{ duration: 0.2 }}
                className={`mt-4 rounded-xl px-4 py-3 text-sm leading-relaxed ${
                  isCorrect ? "bg-emerald-500/10 text-ink" : "bg-amber-500/10 text-ink"
                }`}
              >
                <strong className="font-semibold">{isCorrect ? "Correct. " : "Not quite. "}</strong>
                {item.explanation}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
