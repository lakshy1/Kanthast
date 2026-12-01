/**
 * The content under a set of tabs slides with the choice, as in WhatsApp: pick a later tab and the new
 * content comes in from the right while the old leaves to the left; pick an earlier one and it runs the
 * other way. Lists stacked top to bottom (sidebar, settings) do the same vertically.
 *
 * Mark the tab group `data-panel="<selector of the content>"`. Uses the browser's View Transitions, so
 * the old content really moves out; where they are missing, or motion is reduced, tabs simply switch.
 */
const CHOSEN = '[aria-pressed="true"], [aria-selected="true"], [aria-current]:not([aria-current="false"])';
const NAME = "tab-panel";
const LONGEST_WAIT = 450;

let turn = 0;
let replaying = false;

const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.reduceMotion === "true";

/** The panel, only if it is on screen and nothing (a sheet, a dialog) lies over it. */
function visiblePanel(selector) {
  const panel = document.querySelector(selector);
  if (!panel) return null;
  const box = panel.getBoundingClientRect();
  const top = Math.max(box.top, 0);
  const bottom = Math.min(box.bottom, window.innerHeight);
  if (box.width < 1 || bottom - top < 1) return null;
  const over = document.elementFromPoint(box.left + box.width * 0.75, top + (bottom - top) / 2);
  return !over || panel.contains(over) || over.contains(panel) ? panel : null;
}

/**
 * Runs `update` and slides the panel. `direction` is "next" or "prev", `axis` "x" or "y".
 * `landed` says when the new content is there; if it is slow the switch happens without a slide.
 */
export function slidePanel({ panel: selector, direction, axis = "x", update, landed = () => true }) {
  const panel = document.startViewTransition && !still() ? document.querySelector(selector) : null;
  if (!panel) { update(); return; }

  const mine = ++turn;
  const root = document.documentElement;
  const named = new Set([panel]);
  panel.style.viewTransitionName = NAME;
  root.dataset.slide = direction;
  root.dataset.slideAxis = axis;

  const transition = document.startViewTransition(async () => {
    update();
    const from = performance.now();
    const waiting = () => !landed() || document.querySelector(`${selector}[data-busy], ${selector} [data-busy]`);
    do await pause(16); while (waiting() && performance.now() - from < LONGEST_WAIT);
    if (!landed()) transition.skipTransition();
    // The new page may have drawn a new panel; exactly one element may carry the name.
    const next = document.querySelector(selector);
    if (next !== panel) panel.style.viewTransitionName = "";
    if (next) { next.style.viewTransitionName = NAME; named.add(next); }
  });

  transition.ready.catch(() => {}); // skipped or interrupted: the content has still changed
  transition.finished.finally(() => {
    if (mine !== turn) return; // a newer slide owns the names now
    named.forEach((el) => { el.style.viewTransitionName = ""; });
    delete root.dataset.slide;
    delete root.dataset.slideAxis;
  });
}

export function startSlidingTabs() {
  // Caught on the way down, before React acts, so the old content can be pictured first.
  document.addEventListener("click", (event) => {
    if (replaying || !document.startViewTransition || event.button || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const item = event.target.closest?.("a, button");
    const host = item?.closest("[data-panel]");
    if (!host || item.disabled || item.matches(CHOSEN)) return;
    const items = [...host.querySelectorAll("a, button")];
    const from = items.findIndex((el) => el.matches(CHOSEN));
    if (from < 0 || still() || !visiblePanel(host.dataset.panel)) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    const to = items.indexOf(item);
    // Stacked only if every item shares one column; a row that wraps is still read left to right.
    const column = items[0].getBoundingClientRect().left;
    slidePanel({
      panel: host.dataset.panel,
      direction: to > from ? "next" : "prev",
      axis: items.every((el) => Math.abs(el.getBoundingClientRect().left - column) < 4) ? "y" : "x",
      update: () => { replaying = true; item.click(); replaying = false; },
      landed: () => !item.isConnected || item.matches(CHOSEN),
    });
  }, true);
}
