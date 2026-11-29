import { useEffect, useRef, useState } from "react";
// eslint-disable-next-line no-unused-vars
import { motion, useReducedMotion } from "framer-motion";
import { CaretLeft, CaretRight, Quotes } from "@phosphor-icons/react";
import Reveal from "./Reveal";
import IllustratedAvatar from "./IllustratedAvatar";

const AUTOPLAY_MS = 3500;

function wrappedOffset(index, active, total) {
  let diff = index - active;
  if (diff > total / 2) diff -= total;
  if (diff < -total / 2) diff += total;
  return diff;
}

export default function PilotSection({ people }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduce = useReducedMotion();
  const remainingMsRef = useRef(AUTOPLAY_MS);
  const startedAtRef = useRef(0);
  const touchStartXRef = useRef(null);

  useEffect(() => {
    remainingMsRef.current = AUTOPLAY_MS;
  }, [active]);

  useEffect(() => {
    if (reduce || paused || !people.length || people.length <= 1) return undefined;
    startedAtRef.current = performance.now();
    const delay = Math.max(0, remainingMsRef.current);
    const timer = setTimeout(() => {
      startedAtRef.current = 0;
      remainingMsRef.current = AUTOPLAY_MS;
      setActive((prev) => (prev + 1) % people.length);
    }, delay);
    return () => {
      clearTimeout(timer);
      if (startedAtRef.current > 0) {
        const elapsed = performance.now() - startedAtRef.current;
        remainingMsRef.current = Math.max(0, remainingMsRef.current - elapsed);
        startedAtRef.current = 0;
      }
    };
  }, [active, paused, reduce, people.length]);

  if (!people.length) return null;

  return (
    <div className="band-sky">
      <section aria-labelledby="pilot-heading" className="site-container py-14 md:py-20 overflow-x-clip">
        <Reveal>
          <h2 id="pilot-heading" className="heading-2 max-w-[680px]">Tried by our pilot testers</h2>
          <p className="title-1 mt-4 max-w-[680px] text-ink-muted">
            Reviews from people who tried Kanthast during our pilot, shown with their permission.
          </p>
        </Reveal>

        <div
          className="mt-10 select-none touch-pan-y"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setPaused(false)}
          onTouchStart={(e) => {
            touchStartXRef.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartXRef.current === null || people.length <= 1) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
            const delta = endX - touchStartXRef.current;
            touchStartXRef.current = null;
            if (Math.abs(delta) < 40) return;
            setActive((prev) =>
              delta < 0
                ? (prev + 1) % people.length
                : (prev - 1 + people.length) % people.length
            );
          }}
        >
          <div className="relative mx-auto h-[270px] sm:h-[250px] max-w-4xl" style={{ perspective: "1200px" }}>
            {people.map((person, idx) => {
              const offset = wrappedOffset(idx, active, people.length);
              const abs = Math.abs(offset);
              const isVisible = abs <= 1;
              const isCenter = offset === 0;

              return (
                <motion.figure
                  key={person.name}
                  onClick={() => setActive(idx)}
                  initial={false}
                  animate={{
                    x: `${offset * 68}%`,
                    scale: isCenter ? 1 : 0.86,
                    rotateY: reduce ? 0 : offset * -14,
                    opacity: isVisible ? (isCenter ? 1 : 0.52) : 0,
                    zIndex: isCenter ? 30 : isVisible ? 20 : 10,
                  }}
                  transition={{ type: "spring", stiffness: 260, damping: 28 }}
                  style={{
                    transformStyle: "preserve-3d",
                    pointerEvents: isVisible ? "auto" : "none",
                  }}
                  className={`absolute left-0 right-0 mx-auto top-0 w-[86%] sm:w-[440px] cursor-pointer rounded-3xl border p-6 sm:p-7 backdrop-blur-md transition-shadow ${
                    isCenter
                      ? "border-[var(--school)]/40 bg-white/95 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.16)]"
                      : "border-line bg-white/75 shadow-[0_12px_30px_-10px_rgba(15,23,42,0.08)]"
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full ring-2 ring-white shadow-md">
                      {person.avatar ? (
                        <IllustratedAvatar config={person.avatar} title={person.name} className="h-full w-full" />
                      ) : (
                        <span className="grid h-full w-full place-items-center bg-[var(--school-soft)] text-base font-semibold text-[var(--school-ink)]">
                          {person.name[0]}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="body-1 font-semibold text-ink">{person.name}</div>
                      <div className="caption-1 text-ink-muted">{person.role}</div>
                    </div>
                    <Quotes weight="fill" className="ml-auto text-2xl text-[var(--school)]/35" aria-hidden="true" />
                  </div>

                  <blockquote className="mt-5 text-[15px] sm:text-base font-medium leading-relaxed text-ink">
                    “{person.quote}”
                  </blockquote>
                </motion.figure>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => setActive((prev) => (prev - 1 + people.length) % people.length)}
              aria-label="Previous testimonial"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-white/90 text-ink-muted shadow-sm transition hover:border-[var(--school)] hover:text-ink"
            >
              <CaretLeft weight="bold" className="text-sm" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-2" role="tablist" aria-label="Choose testimonial">
              {people.map((person, i) => {
                const isCurrent = i === active;
                return (
                  <button
                    key={person.name}
                    type="button"
                    role="tab"
                    aria-selected={isCurrent}
                    aria-label={`Show testimonial from ${person.name}`}
                    onClick={() => setActive(i)}
                    className={`relative h-1.5 overflow-hidden rounded-full transition-all duration-300 ${
                      isCurrent ? "w-9 bg-[var(--school)]/25" : "w-2 bg-ink/20 hover:bg-ink/40"
                    }`}
                  >
                    {isCurrent && (
                      <motion.span
                        key={`${person.name}-${active}-${paused ? "paused" : "run"}`}
                        initial={{ scaleX: reduce ? 1 : 0 }}
                        animate={{ scaleX: paused ? undefined : 1 }}
                        transition={{ duration: AUTOPLAY_MS / 1000, ease: "linear" }}
                        style={{ transformOrigin: "left" }}
                        className="absolute inset-0 rounded-full bg-[var(--school-ink)]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setActive((prev) => (prev + 1) % people.length)}
              aria-label="Next testimonial"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-white/90 text-ink-muted shadow-sm transition hover:border-[var(--school)] hover:text-ink"
            >
              <CaretRight weight="bold" className="text-sm" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
