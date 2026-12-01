import { createElement, useCallback, useEffect, useId, useRef, useState } from "react";
// eslint-disable-next-line no-unused-vars -- used as <motion.*> in JSX
import { AnimatePresence, motion } from "framer-motion";
import { FiCheck, FiChevronDown } from "react-icons/fi";
import { haptic } from "../../native";

/**
 * A pill that opens a list of choices. `options` are { value, label, hint?, icon?, tone? };
 * the highlight in the list flows between rows as the pointer or arrow keys move.
 */
export default function Dropdown({ label, value, options, onChange, className = "" }) {
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const root = useRef(null);
  const list = useRef(null);
  const trigger = useRef(null);
  const id = useId();
  const chosen = Math.max(options.findIndex((option) => option.value === value), 0);
  const current = options[chosen];

  const show = () => { setCursor(chosen); setOpen(true); };
  const close = () => { setOpen(false); trigger.current?.focus({ preventScroll: true }); };
  const pick = (index) => {
    haptic("light");
    close();
    if (options[index].value !== value) onChange(options[index].value);
  };

  useEffect(() => {
    if (!open) return;
    const outside = (event) => { if (!root.current?.contains(event.target)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  useEffect(() => {
    if (open) list.current?.children[cursor]?.scrollIntoView({ block: "nearest" });
  }, [open, cursor]);

  const onListKey = (event) => {
    const last = options.length - 1;
    const moves = { ArrowDown: Math.min(cursor + 1, last), ArrowUp: Math.max(cursor - 1, 0), Home: 0, End: last };
    if (event.key in moves) { event.preventDefault(); setCursor(moves[event.key]); }
    else if (event.key === "Enter" || event.key === " ") { event.preventDefault(); pick(cursor); }
    else if (event.key === "Escape") { event.preventDefault(); close(); }
    else if (event.key === "Tab") setOpen(false);
    else if (event.key.length === 1) {
      const key = event.key.toLowerCase();
      const next = [...options.keys()].map((i) => (cursor + 1 + i) % options.length).find((i) => options[i].label.toLowerCase().startsWith(key));
      if (next !== undefined) setCursor(next);
    }
  };

  // Opens under its button, or over it where there is more room, inside the window and any scrolling parent.
  const keepOnScreen = useCallback((panel) => {
    if (!panel) return;
    const box = root.current.getBoundingClientRect();
    const left = Math.max(12, Math.min(box.left, document.documentElement.clientWidth - panel.offsetWidth - 12));
    panel.style.left = `${left - box.left}px`;
    let top = 0;
    let bottom = window.innerHeight;
    for (let node = root.current.parentElement; node; node = node.parentElement) {
      if (!/auto|scroll|hidden/.test(getComputedStyle(node).overflowY)) continue;
      const clip = node.getBoundingClientRect();
      top = Math.max(top, clip.top);
      bottom = Math.min(bottom, clip.bottom);
      break;
    }
    const below = bottom - box.bottom - 16;
    const above = box.top - top - 16;
    const up = below < Math.min(panel.offsetHeight, 260) && above > below;
    panel.classList.toggle("is-up", up);
    // the heading above the list takes about 40px of the room
    panel.querySelector("ul").style.maxHeight = `${Math.max(Math.min((up ? above : below) - 40, 420), 132)}px`;
  }, []);

  const mark = (option) => option?.icon && <i aria-hidden="true">{createElement(option.icon)}</i>;

  return (
    <div ref={root} className={`pg-drop ${className}`}>
      <button
        ref={trigger}
        type="button"
        className={`pg-drop-trigger is-${current?.tone || "blue"}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${current?.label ?? ""}`}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(event) => { if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); show(); } }}
      >
        {mark(current)}
        <span>{current?.label}</span>
        <FiChevronDown aria-hidden="true" className="pg-drop-chevron" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            ref={keepOnScreen}
            // role="dialog" lets the Android back button close this before leaving the page.
            role="dialog"
            aria-label={label}
            className="pg-drop-panel"
            initial={{ opacity: 0, y: -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97, transition: { duration: 0.12 } }}
            transition={{ type: "spring", stiffness: 480, damping: 32 }}
            onKeyDown={(event) => { if (event.key === "Escape") close(); }}
          >
            <p aria-hidden="true">{label}</p>
            <ul
              ref={(node) => { list.current = node; node?.focus({ preventScroll: true }); }}
              role="listbox"
              tabIndex={-1}
              aria-label={label}
              aria-activedescendant={`${id}-${cursor}`}
              onKeyDown={(event) => { event.stopPropagation(); onListKey(event); }}
              data-liquid='[data-liquid-active="true"]'
            >
              {options.map((option, index) => (
                <li
                  key={option.value}
                  id={`${id}-${index}`}
                  role="option"
                  aria-selected={index === chosen}
                  data-liquid-active={index === cursor}
                  className={`is-${option.tone || "blue"}`}
                  onMouseMove={() => setCursor(index)}
                  onClick={() => pick(index)}
                >
                  {mark(option)}
                  <span><b>{option.label}</b>{option.hint && <small>{option.hint}</small>}</span>
                  {index === chosen && <FiCheck aria-hidden="true" />}
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
