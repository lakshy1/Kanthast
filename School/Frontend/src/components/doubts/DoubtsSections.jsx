import { createElement } from "react";
import { Link } from "react-router-dom";
import { FiMessageSquare, FiCpu, FiBookmark } from "react-icons/fi";

const SECTIONS = [
  { key: "class", to: "/doubts/class", label: "Class feed", icon: FiMessageSquare },
  { key: "ask", to: "/doubts/ask", label: "Ask AI", icon: FiCpu },
  { key: "mine", to: "/doubts/mine", label: "My doubts", icon: FiBookmark },
];

/**
 * The three Doubts sections as frosted-glass segmented pill tabs.
 */
export default function DoubtsSections({ current, exact = true }) {
  return (
    <nav aria-label="Doubts sections" className="w-full sm:w-auto">
      <ul className="grid grid-cols-3 sm:inline-flex items-center gap-1 rounded-sheet border border-white/60 dark:border-white/10 bg-white/70 dark:bg-slate-900/70 p-1 shadow-e1 backdrop-blur-xl backdrop-saturate-150">
        {SECTIONS.map(({ key, to, label, icon }) => {
          const active = current === key;
          return (
            <li key={key} className="flex min-w-0">
              <Link
                to={to}
                aria-current={active ? (exact ? "page" : "true") : undefined}
                className={`inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-card px-3 py-2 text-xs font-bold transition-colors ${
                  active
                    ? "bg-brand text-brand-fg shadow-e1"
                    : "text-ink-muted hover:bg-surface-sunken/70 hover:text-ink"
                }`}
              >
                {createElement(icon, { size: 14, "aria-hidden": true })}
                <span className="truncate">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
