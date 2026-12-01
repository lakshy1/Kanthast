import { Children, useCallback, useEffect, useRef, useState } from "react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import useSlider from "../../utils/useSlider";

/**
 * A grid on tablets and desktops; on phones the same cards become a swipeable
 * row that snaps one card at a time, with the next card peeking in and dots
 * underneath. Tracks the visible card with IntersectionObserver.
 */
export default function SnapRow({ children, label, columns = "md:grid-cols-3", itemWidth = "w-[85%]", onActiveChange }) {
  const trackRef = useRef(null);
  const itemRefs = useRef([]);
  const [active, setActive] = useState(0);
  const items = Children.toArray(children);
  const { attach, atStart, atEnd } = useSlider();
  const setTrack = useCallback((el) => { trackRef.current = el; attach(el); }, [attach]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const index = Number(entry.target.dataset.index);
            setActive(index);
            onActiveChange?.(index);
          }
        });
      },
      { root: track, threshold: 0.6 }
    );
    itemRefs.current.forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, [items.length, onActiveChange]);

  const goTo = (index) => {
    const el = itemRefs.current[index];
    if (!el || !trackRef.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    trackRef.current.scrollTo({ left: el.offsetLeft - trackRef.current.offsetLeft, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <div className="min-w-0">
      <ul
        ref={setTrack}
        aria-label={label}
        className={`sh-snap flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 md:grid md:gap-6 md:overflow-visible md:pb-0 ${columns}`}
      >
        {items.map((child, index) => (
          <li
            key={child.key ?? index}
            ref={(el) => (itemRefs.current[index] = el)}
            data-index={index}
            className={`${itemWidth} shrink-0 snap-start md:w-auto`}
          >
            {child}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-center justify-center gap-2.5 md:hidden">
        <button
          type="button"
          onClick={() => goTo(Math.max(active - 1, 0))}
          disabled={atStart}
          aria-label={`Previous ${label.toLowerCase()}`}
          className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/60 dark:border-white/10 bg-white/70 dark:bg-slate-900/70 text-ink-muted backdrop-blur-md transition-colors hover:bg-white hover:text-ink dark:hover:bg-slate-800 disabled:opacity-30"
        >
          <CaretLeft weight="bold" size={12} aria-hidden="true" />
        </button>
        <div className="flex items-center">
          {items.map((_, index) => (
            <button
              key={index}
              type="button"
              onClick={() => goTo(index)}
              aria-label={`Show ${label.toLowerCase()} ${index + 1} of ${items.length}`}
              aria-current={active === index ? "true" : undefined}
              className="grid h-6 w-6 place-items-center rounded-full"
            >
              <span
                className={`block h-2 rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  active === index ? "w-6 bg-[var(--school-ink)]" : "w-2 bg-line-strong"
                }`}
              />
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => goTo(Math.min(active + 1, items.length - 1))}
          disabled={atEnd}
          aria-label={`Next ${label.toLowerCase()}`}
          className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/60 dark:border-white/10 bg-white/70 dark:bg-slate-900/70 text-ink-muted backdrop-blur-md transition-colors hover:bg-white hover:text-ink dark:hover:bg-slate-800 disabled:opacity-30"
        >
          <CaretRight weight="bold" size={12} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
