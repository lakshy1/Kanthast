import { Accent } from "../ui/Brandmarks";
import DoubtsSections from "./DoubtsSections";

/**
 * Unified frosted-glass workspace shell across every Doubts view (Class feed,
 * Ask AI, My doubts, and Thread detail), aligned with Dashboard & Practice Studio.
 */
export default function DoubtsShell({ classLabel = "", current, exact = true, count = null, action = null, children }) {
  const showPeerControls = current !== "ask" && Boolean(count || action);

  return (
    <div className={`db is-school doubts overflow-x-clip ${current === "ask" ? "dbs is-ask" : "pb-10"}`}>
      <header className="db-hero !grid-cols-1 !gap-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
            <h1 className="db-title !mt-0">
              Class <Accent after="">Doubts</Accent>
            </h1>
            {classLabel ? (
              <span className="inline-flex items-center rounded-full border border-white/60 dark:border-white/10 bg-white/70 dark:bg-slate-900/70 px-3 py-1 text-xs font-bold text-ink-muted backdrop-blur-md">
                {classLabel}
              </span>
            ) : null}
          </div>

          {showPeerControls && (
            <div className="flex items-center justify-between sm:justify-end gap-2.5 flex-shrink-0">
              {count ? (
                <span
                  className="inline-flex items-center rounded-full border border-white/60 dark:border-white/10 bg-white/70 dark:bg-slate-900/70 px-3 py-1 text-xs font-semibold text-ink-muted tabular-nums backdrop-blur-md"
                  aria-live="polite"
                >
                  {count}
                </span>
              ) : null}
              {action}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <DoubtsSections current={current} exact={exact} />
        </div>
      </header>
      <div className={current === "ask" ? "dbs-body" : "mt-4"}>{children}</div>
    </div>
  );
}
