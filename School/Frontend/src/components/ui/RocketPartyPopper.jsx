import { useMemo } from "react";
// eslint-disable-next-line no-unused-vars
import { motion, useReducedMotion } from "framer-motion";
import { FaRocket } from "react-icons/fa";

const CONFETTI_COLORS = [
  "#22d3ee",
  "#3b82f6",
  "#f59e0b",
  "#10b981",
  "#ec4899",
  "#8b5cf6",
];

export default function RocketPartyPopper({
  title = "Session Complete!",
  subtitle = "Great work — keep the streak going.",
  className = "",
}) {
  const reduce = useReducedMotion();

  const particles = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => {
        const angle = (i / 16) * Math.PI * 2;
        const dist = 46 + (i % 3) * 18;
        return {
          id: i,
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist - 10,
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          size: i % 2 === 0 ? 7 : 5,
          delay: (i % 4) * 0.04,
        };
      }),
    []
  );

  return (
    <div className={`relative flex flex-col items-center text-center ${className}`}>
      <div className="relative flex h-20 w-20 items-center justify-center">
        {!reduce &&
          particles.map((p) => (
            <motion.span
              key={p.id}
              aria-hidden="true"
              initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
              animate={{
                x: p.x,
                y: p.y,
                scale: [0, 1.2, 0.9],
                opacity: [1, 1, 0],
              }}
              transition={{
                duration: 1.1,
                delay: p.delay,
                ease: [0.22, 1, 0.36, 1],
              }}
              style={{
                width: p.size,
                height: p.size,
                backgroundColor: p.color,
              }}
              className="absolute rounded-full"
            />
          ))}

        <motion.div
          initial={reduce ? { scale: 1 } : { scale: 0.5, y: 12, rotate: -15 }}
          animate={{ scale: 1, y: 0, rotate: 0 }}
          transition={
            reduce
              ? { duration: 0 }
              : { type: "spring", stiffness: 360, damping: 18 }
          }
          className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand/15 text-brand shadow-e2"
        >
          <FaRocket className="h-6 w-6" />
        </motion.div>
      </div>

      <h3 className="mt-2 font-display text-lg font-bold text-ink">{title}</h3>
      {subtitle && <p className="mt-0.5 text-sm text-ink-muted">{subtitle}</p>}
    </div>
  );
}
