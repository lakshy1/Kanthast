// Collapsible sidebar, behaving like the Infrascope console's rail:
// dynamic rests as icons and opens under the pointer or keyboard focus; static stays where it was put.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

const KEY = "kanthastSchoolSidebar";
// A short delay, so a pointer crossing the rail does not fling it open. Closing is immediate.
const OPEN_MS = 140;
const HOVER = "(hover: hover) and (pointer: fine)";

// Kept apart from the account settings: it belongs to this device, and a settings sync must not reset it.
function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
    // null: the student has not chosen, so the screen width decides.
    return { mode: saved.mode === "static" ? "static" : "dynamic", collapsed: typeof saved.collapsed === "boolean" ? saved.collapsed : null };
  } catch {
    return { mode: "dynamic", collapsed: null };
  }
}

// Narrower than this, as on a tablet held upright, the sidebar starts as an icon rail.
const NARROW = "(max-width: 1099px)";

function useMedia(text) {
  return useSyncExternalStore(
    useCallback((onChange) => {
      const query = window.matchMedia(text);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    }, [text]),
    () => window.matchMedia(text).matches,
    () => false
  );
}

export default function useSidebar() {
  const [pref, setPref] = useState(read);
  const [hovered, setHovered] = useState(false);
  const [keyboard, setKeyboard] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const timer = useRef(null);
  const hasHover = useMedia(HOVER);
  const narrow = useMedia(NARROW);
  const collapsed = pref.collapsed ?? narrow;
  // Touch screens cannot hover, so there dynamic behaves as static and keeps the toggle.
  const auto = pref.mode === "dynamic" && hasHover;
  const expanded = auto ? hovered || keyboard || menuOpen : !collapsed;

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(pref)); } catch { /* private mode: the choice lasts this visit */ }
  }, [pref]);

  // The page's left padding follows the rail; CSS reads this attribute.
  useLayoutEffect(() => {
    document.documentElement.dataset.sidebar = expanded ? "open" : "closed";
    return () => { delete document.documentElement.dataset.sidebar; };
  }, [expanded]);

  const cancel = () => {
    clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => cancel, []);

  const open = (event) => {
    if (event.pointerType === "touch" || hovered || timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      setHovered(true);
    }, OPEN_MS);
  };
  const close = () => {
    cancel();
    setHovered(false);
  };

  return {
    expanded,
    auto,
    mode: pref.mode,
    // Choosing static opens the rail, otherwise the setting looks like it did nothing.
    setMode: (mode) => setPref((p) => ({ mode, collapsed: mode === "static" ? false : p.collapsed })),
    toggle: () => setPref((p) => ({ ...p, collapsed: !collapsed })),
    close,
    setMenuOpen,
    handlers: {
      onPointerEnter: open,
      onPointerMove: open,
      onPointerLeave: close,
      // Only keyboard focus holds it open; a clicked link keeps focus and must not.
      onFocus: (e) => { if (e.target.matches(":focus-visible")) setKeyboard(true); },
      onBlur: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setKeyboard(false); },
    },
  };
}
