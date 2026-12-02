import PageHeader from "../app/PageHeader";
import DoubtsSections from "./DoubtsSections";

/**
 * Unified compact workspace shell across every Doubts view (Class feed, Ask AI,
 * My doubts, and Thread detail). Keeps header height, tabs, and horizontal gutters
 * locked seamlessly across section switches.
 */
export default function DoubtsShell({ classLabel = "", current, exact = true, count = null, action = null, children }) {
  const showPeerControls = current !== "ask" && current !== "explain" && Boolean(count || action);

  return (
    <div className="db is-school doubts dbs is-workspace dash">
      <PageHeader title="Class" accent="Doubts." subtitle={classLabel ? `${classLabel} · Ask, answer and learn together.` : "Ask, answer and learn together."}>
        <DoubtsSections current={current} exact={exact} inline />
        {showPeerControls && (
          <div className="hidden md:flex items-center gap-2.5 flex-shrink-0">
            {count ? (
              <span className="dbs-count" aria-live="polite">
                {count}
              </span>
            ) : null}
            {action}
          </div>
        )}
      </PageHeader>
      <div className="dbs-body">{children}</div>
    </div>
  );
}
