// The boot loader lives in index.html (pure HTML/CSS) so it shows before any
// JavaScript or stylesheet loads. hideBootLoader() is called once the first page
// has rendered. It waits for:
//   - the intro to finish (about 1.7s, only the first time this device ever opens the
//     app; after that the loader is "quick" and covers real loading time only), so the
//     intro always appears fully;
//   - the app stylesheet (non-blocking in production), so the page is never
//     shown unstyled.
// Then it lifts away and removes itself.
const INTRO_MS = 1700;
const QUICK_MS = 0;

const cssReady = () =>
  getComputedStyle(document.documentElement).getPropertyValue("--kb-edge").trim() !== "";

export function hideBootLoader() {
  const el = document.getElementById("boot-loader");
  if (!el || el.dataset.done) return;
  el.dataset.done = "1";
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const minimum = reduced ? 0 : el.classList.contains("is-quick") ? QUICK_MS : INTRO_MS;
  const finish = () => {
    const waiting = performance.now() < minimum || (!cssReady() && performance.now() < 15000);
    if (waiting) {
      window.setTimeout(finish, 60);
      return;
    }
    try {
      localStorage.setItem("kanthastIntroSeen", "1");
    } catch {
      /* private mode: the intro just plays again next time */
    }
    el.classList.add("is-done");
    window.setTimeout(() => el.remove(), el.classList.contains("is-quick") ? 250 : 750);
  };
  finish();
}
