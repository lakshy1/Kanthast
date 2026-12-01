import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { haptic } from "../../native";

const TRIGGER = 70; // px of pull, after resistance, that refreshes

// True when anything under the finger, up to the page, has been scrolled down.
function scrolled(element) {
  for (let el = element; el instanceof Element; el = el.parentElement) {
    if (el.scrollTop > 0) return true;
  }
  return window.scrollY > 0;
}

/** Touch screens: pull down at the top of a page to fetch it again. */
export default function PullToRefresh() {
  const queryClient = useQueryClient();
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const state = useRef({ y: null, x: 0, pull: 0 });

  useEffect(() => {
    const s = state.current;
    const reset = () => {
      s.y = null;
      s.pull = 0;
      setPull(0);
    };
    const start = (e) => {
      const t = e.touches[0];
      const blocked = e.touches.length > 1 || !e.target.closest?.("main") || document.querySelector('[role="dialog"]') || scrolled(e.target);
      s.y = blocked ? null : t.clientY;
      s.x = t.clientX;
    };
    const move = (e) => {
      if (s.y === null) return;
      const dy = e.touches[0].clientY - s.y;
      // Sideways swipes (carousels, cards) are left alone.
      if (dy <= 0 || Math.abs(e.touches[0].clientX - s.x) > dy) {
        if (s.pull) reset();
        return;
      }
      const next = Math.min(110, dy * 0.45);
      if (next >= TRIGGER && s.pull < TRIGGER) haptic("light");
      s.pull = next;
      setPull(next);
    };
    const end = async () => {
      const go = s.pull >= TRIGGER;
      reset();
      if (!go) return;
      setBusy(true);
      // At least long enough to be seen; refetch only what is on screen.
      await Promise.all([queryClient.refetchQueries({ type: "active" }), new Promise((r) => setTimeout(r, 500))]).catch(() => {});
      setBusy(false);
    };
    window.addEventListener("touchstart", start, { passive: true });
    window.addEventListener("touchmove", move, { passive: true });
    window.addEventListener("touchend", end);
    window.addEventListener("touchcancel", reset);
    return () => {
      window.removeEventListener("touchstart", start);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", end);
      window.removeEventListener("touchcancel", reset);
    };
  }, [queryClient]);

  const shown = busy ? TRIGGER : pull;
  return (
    <>
      <div className={`kb-pull${busy ? " is-busy" : ""}`} style={{ opacity: Math.min(1, shown / TRIGGER), transform: `translate(-50%, ${shown - 44}px) rotate(${shown * 3}deg)` }} aria-hidden="true" />
      <p className="sr-only" role="status">{busy ? "Refreshing" : ""}</p>
    </>
  );
}
