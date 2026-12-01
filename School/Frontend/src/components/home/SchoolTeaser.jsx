import { useState } from "react";
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Check, X, Lightbulb, Triangle } from "@phosphor-icons/react";
import Reveal from "./Reveal";

const TOPICS = {
  science: {
    id: "science",
    tab: "Class X · Electricity",
    question: "If you double the voltage across a fixed 4Ω resistor, what happens to the current?",
    options: ["It halves", "It doubles", "It stays the same"],
    correct: 1,
    explanation: "By Ohm's Law (I = V / R), current rises linearly with voltage when resistance stays constant.",
  },
  maths: {
    id: "maths",
    tab: "Class IX · Triangles",
    question: "If two angles of a triangle are 50° and 65°, what is the third angle?",
    options: ["55°", "65°", "75°"],
    correct: 1,
    explanation: "The angle sum property of a triangle is always 180° (180° − 50° − 65° = 65°).",
  },
};

export default function SchoolTeaser() {
  const [topic, setTopic] = useState("science");
  const [selected, setSelected] = useState(null);
  const [voltage, setVoltage] = useState(6);
  const [angleA, setAngleA] = useState(50);
  const reduce = useReducedMotion();

  const item = TOPICS[topic];
  const isCorrect = selected === item.correct;
  const currentAmps = (voltage / 4).toFixed(1);
  const glowOpacity = Math.min(1, 0.25 + (voltage / 12) * 0.75);
  const angleC = 180 - 65 - angleA;

  const switchTopic = (next) => {
    setTopic(next);
    setSelected(null);
  };

  return (
    <section aria-labelledby="school-teaser-heading" className="site-container py-12 md:py-16">
      <Reveal>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="caption-3 text-[var(--school-ink)]">Try an NCERT idea</p>
            <h2 id="school-teaser-heading" className="heading-2 mt-1">
              Play with it, then check yourself
            </h2>
          </div>

          <div className="inline-flex rounded-full border border-line bg-surface p-1" role="tablist" aria-label="Sample NCERT topic">
            {Object.values(TOPICS).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={topic === t.id}
                onClick={() => switchTopic(t.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  topic === t.id ? "bg-[var(--school)] text-[#2b1600]" : "text-ink-muted hover:text-ink"
                }`}
              >
                {t.tab}
              </button>
            ))}
          </div>
        </div>
      </Reveal>

      <div className="sh-card mt-6 p-6 md:p-8">
        {topic === "science" ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface-sunken px-4 py-3.5">
            <div className="flex items-center gap-3">
              <span
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-amber-400/20 text-amber-600 dark:text-amber-300 transition-all"
                style={{
                  boxShadow: `0 0 ${Math.round(voltage * 1.8)}px rgba(245, 158, 11, ${glowOpacity})`,
                  opacity: glowOpacity,
                }}
                aria-hidden="true"
              >
                <Lightbulb weight="duotone" className="text-xl" />
              </span>
              <div className="text-sm">
                <div className="font-semibold text-ink">
                  Voltage: <span className="tabular-nums">{voltage}V</span> → Current:{" "}
                  <span className="tabular-nums text-[var(--school-ink)]">{currentAmps}A</span>
                </div>
                <div className="text-xs text-ink-muted">Fixed resistor R = 4Ω · Drag to test</div>
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-ink-muted">
              <span>2V</span>
              <input
                type="range"
                min={2}
                max={12}
                step={2}
                value={voltage}
                onChange={(e) => setVoltage(Number(e.target.value))}
                aria-label="Adjust circuit voltage"
                className="accent-[var(--school-ink)] cursor-pointer"
              />
              <span>12V</span>
            </label>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface-sunken px-4 py-3.5">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--school-soft)] text-[var(--school-ink)]" aria-hidden="true">
                <Triangle weight="duotone" className="text-xl" />
              </span>
              <div className="text-sm">
                <div className="font-semibold text-ink">
                  Angles: <span className="tabular-nums">{angleA}° + 65° + {angleC}° = 180°</span>
                </div>
                <div className="text-xs text-ink-muted">Drag Angle A to watch Angle C balance to 180°</div>
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-ink-muted">
              <span>20°</span>
              <input
                type="range"
                min={20}
                max={100}
                step={5}
                value={angleA}
                onChange={(e) => setAngleA(Number(e.target.value))}
                aria-label="Adjust triangle angle A"
                className="accent-[var(--school-ink)] cursor-pointer"
              />
              <span>100°</span>
            </label>
          </div>
        )}

        <h3 className="title-card mt-5 text-ink">{item.question}</h3>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {item.options.map((opt, idx) => {
            const picked = selected === idx;
            const right = idx === item.correct;
            let stateClass = "border-line bg-surface hover:border-[var(--school)]";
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
                {selected !== null && right && <Check weight="bold" className="text-emerald-600" aria-hidden="true" />}
                {selected !== null && picked && !right && <X weight="bold" className="text-rose-600" aria-hidden="true" />}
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
              <strong className="font-semibold">{isCorrect ? "Spot on. " : "Not quite. "}</strong>
              {item.explanation}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
