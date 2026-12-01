import { useCallback, useEffect, useRef, useState } from "react";
import { edgesOf, nextStop } from "./slider";

/**
 * Drives a sideways scroller from a pair of arrows. Give `attach` to the scrolling element's `ref`. The edges follow
 * every way of moving (arrows, swipe, trackpad, keyboard focus) and every change of size or content.
 */
export default function useSlider() {
  const [track, attach] = useState(null);
  const [edges, setEdges] = useState({ overflows: false, atStart: true, atEnd: true });
  const goal = useRef(null);

  useEffect(() => {
    if (!track) return undefined;
    let frame = 0;
    const read = () => {
      frame = 0;
      const next = edgesOf(track);
      setEdges((now) => (Object.keys(next).every((k) => now[k] === next[k]) ? now : next));
    };
    const schedule = () => { frame ||= requestAnimationFrame(read); };
    const sizes = new ResizeObserver(schedule);
    const watch = () => { sizes.disconnect(); [track, ...track.children].forEach((el) => sizes.observe(el)); schedule(); };
    const items = new MutationObserver(watch);
    items.observe(track, { childList: true });
    // A swipe or wheel takes over from any arrow still gliding.
    const takeOver = () => { goal.current = null; };
    track.addEventListener("scroll", schedule, { passive: true });
    track.addEventListener("pointerdown", takeOver, { passive: true });
    track.addEventListener("wheel", takeOver, { passive: true });
    watch();
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      items.disconnect();
      track.removeEventListener("scroll", schedule);
      track.removeEventListener("pointerdown", takeOver);
      track.removeEventListener("wheel", takeOver);
    };
  }, [track]);

  const go = useCallback((direction) => {
    const first = track?.children[0];
    if (!first) return;
    const starts = [...track.children].map((el) => el.offsetLeft - first.offsetLeft);
    // Quick repeat presses count from where the last one is heading, not from mid-glide.
    const from = goal.current && performance.now() - goal.current.at < 600 ? goal.current.left : track.scrollLeft;
    const view = track.clientWidth - 2 * parseFloat(getComputedStyle(track).paddingLeft);
    const left = nextStop(starts, first.offsetWidth, view, from, direction);
    goal.current = { left, at: performance.now() };
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.reduceMotion === "true";
    track.scrollTo({ left, behavior: still ? "auto" : "smooth" });
  }, [track]);

  return { attach, go, ...edges };
}
