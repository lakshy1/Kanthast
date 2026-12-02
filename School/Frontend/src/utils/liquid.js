/**
 * Liquid tabs. Any element marked `data-liquid` gets one pill (its ::before, see liquid.css) behind
 * the chosen child, and the pill flows to the next choice: the leading edge runs ahead, the trailing
 * edge follows. Give `data-liquid` a selector when the chosen child is not marked with ARIA state,
 * and mark a part of that child `data-liquid-at` to back only that part.
 */
const CHOSEN = '[aria-pressed="true"], [aria-checked="true"], [aria-selected="true"], [aria-current]:not([aria-current="false"])';
const SIDES = ["left", "top", "width", "height"];

const mix = (a, b, t) => a + (b - a) * t;

/** One axis part-way through: [start, size] pairs in, [start, size] out. */
function stretch([a, as], [b, bs]) {
  const forward = b + bs / 2 > a + as / 2;
  let start = mix(a, b, forward ? 0.18 : 0.86);
  let end = mix(a + as, b + bs, forward ? 0.86 : 0.18);
  // Over a long jump the tail is pulled along, so the pill never smears across a whole list.
  const longest = (as + bs) * 1.75;
  if (end - start > longest) {
    if (forward) start = end - longest;
    else end = start + longest;
  }
  return [start, end - start];
}

/** The keyframes that carry a [x, y, w, h] box to another one. */
export function flowFrames(from, to) {
  const [x, w] = stretch([from[0], from[2]], [to[0], to[2]]);
  const [y, h] = stretch([from[1], from[3]], [to[1], to[3]]);
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const sideways = Math.abs(dx) >= Math.abs(dy);
  // The pill thins across the direction of travel, as if the same liquid were spread longer.
  const mid = sideways ? [x, y + h * 0.07, w, h * 0.86] : [x + w * 0.04, y, w * 0.92, h];
  // Then it squashes a little against where it lands before settling.
  const give = Math.min(4, Math.hypot(dx, dy) * 0.04);
  const land = sideways
    ? [to[0] + (dx > 0 ? give : 0), to[1] - give / 4, to[2] - give, to[3] + give / 2]
    : [to[0] - give / 4, to[1] + (dy > 0 ? give : 0), to[2] + give / 2, to[3] - give];
  const frame = (box, offset, easing) => ({ ...Object.fromEntries(SIDES.map((s, i) => [s, `${box[i]}px`])), offset, ...(easing && { easing }) });
  return [
    frame(from, 0, "cubic-bezier(.5,0,.6,1)"),
    frame(mid, 0.42, "cubic-bezier(.2,.7,.35,1)"),
    frame(land, 0.76, "ease-in-out"),
    frame(to, 1),
  ];
}

/** Where `el` sits inside `host`, ignoring transforms (press squash, entrance animations). */
function boxIn(el, host) {
  let x = 0;
  let y = 0;
  let node = el;
  while (node && node !== host) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent;
    if (node && node !== host) {
      x += node.clientLeft;
      y += node.clientTop;
    }
  }
  return node === host ? [x, y, el.offsetWidth, el.offsetHeight] : null;
}

export function startLiquid() {
  const seen = new WeakMap(); // host -> { target, box }
  const watched = new WeakSet();
  const remembered = new Map(); // group name -> last box, so a group redrawn by a new page still flows
  let frame = 0;
  const schedule = () => { frame ||= requestAnimationFrame(run); };
  const sizes = new ResizeObserver(schedule);

  const place = (host) => {
    if (!watched.has(host)) { watched.add(host); sizes.observe(host); }
    const chosen = host.querySelector(host.dataset.liquid || CHOSEN);
    const target = chosen && (chosen.querySelector("[data-liquid-at]") || chosen);
    const box = target?.offsetWidth ? boxIn(target, host) : null;
    if (!box) {
      host.removeAttribute("data-lq");
      seen.delete(host);
      return;
    }
    if (!watched.has(target)) { watched.add(target); sizes.observe(target); }
    const name = host.getAttribute("aria-label") || host.closest("[aria-label]")?.getAttribute("aria-label");
    const last = seen.get(host);
    const before = name ? remembered.get(name) : null;
    if (name) remembered.set(name, { host, box, at: performance.now() });
    if (last && last.target === target && last.box.every((n, i) => n === box[i])) return;

    // A new choice flows. The same choice that only moved or resized (layout, font load) snaps.
    let from = null;
    if (last && last.target !== target) {
      const now = getComputedStyle(host, "::before");
      from = SIDES.map((s) => parseFloat(now[s]));
    } else if (!last && before && !before.host.isConnected && performance.now() - before.at < 1500) {
      from = before.box;
    }

    SIDES.forEach((s, i) => host.style.setProperty(`--lq-${s[0]}`, `${box[i]}px`));
    host.setAttribute("data-lq", "");
    seen.set(host, { target, box });

    if (!from || from.some((n) => !Number.isFinite(n)) || from.every((n, i) => n === box[i])) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.reduceMotion === "true") return;
    const running = host.getAnimations({ subtree: true }).filter((a) => a.id === "liquid" && a.effect.target === host);
    running.forEach((a) => a.cancel());
    const distance = Math.hypot(box[0] - from[0], box[1] - from[1]);
    // Hovering down a list, or changing course mid-flow, must not restart the stretch from a half-stretched pill
    // (that is the jump): glide from where the pill is now, and take longer for a longer way.
    if (running.length || host.hasAttribute("data-liquid-quick")) {
      const edge = (b) => Object.fromEntries(SIDES.map((s, i) => [s, `${b[i]}px`]));
      host.animate([edge(from), edge(box)], { duration: Math.min(300, 150 + distance * 0.35), easing: "cubic-bezier(.2,.8,.3,1)", pseudoElement: "::before", id: "liquid" });
      return;
    }
    host.animate(flowFrames(from, box), { duration: Math.min(560, 380 + distance * 0.3), pseudoElement: "::before", id: "liquid" });
  };

  function run() {
    frame = 0;
    document.querySelectorAll("[data-liquid]").forEach(place);
  }

  new MutationObserver(schedule).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["aria-pressed", "aria-checked", "aria-selected", "aria-current", "data-liquid-active", "class"],
  });
  document.fonts?.ready.then(schedule);
  schedule();
}
