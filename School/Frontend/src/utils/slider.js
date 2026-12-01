// Where a sideways scroller stands, and where its arrows should take it next.

/** `atStart` and `atEnd` allow for the part pixels browsers leave at either end. */
export function edgesOf({ scrollLeft, scrollWidth, clientWidth }) {
  const max = Math.max(scrollWidth - clientWidth, 0);
  return { overflows: max > 2, atStart: scrollLeft <= 2, atEnd: scrollLeft >= max - 2 };
}

/**
 * The scroll position one tap along: two cards when three or more are in view, otherwise one, so most of
 * what was on screen stays there. `starts` are the cards' left edges from the first card, so a tap always
 * lands on a whole card (or flush with the end).
 */
export function nextStop(starts, width, view, from, direction) {
  const max = Math.max((starts.at(-1) ?? 0) + width - view, 0);
  const pitch = starts[1] - starts[0] || width;
  const inView = Math.floor((view - width) / pitch + 0.05) + 1;
  const step = inView >= 3 ? 2 : 1;
  const stop = direction > 0
    ? starts.filter((s) => s > from + 2)[step - 1] ?? max
    : starts.filter((s) => s < from - 2).at(-step) ?? 0;
  return Math.min(Math.max(stop, 0), max);
}
