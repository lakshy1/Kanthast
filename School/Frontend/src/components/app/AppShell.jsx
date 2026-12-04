import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { FiBarChart2, FiBell, FiBookOpen, FiChevronLeft, FiGrid, FiHelpCircle, FiHome, FiSearch, FiSettings, FiUser } from "react-icons/fi";
import useSidebar from "./useSidebar";
import PullToRefresh from "./PullToRefresh";
import { haptic } from "../../native";
import AccountMenu from "../AccountMenu";
import Modal from "../ui/Modal";
import useLiveVideos from "../../utils/useLiveVideos";
import { buildSchoolSubjects, lessonHref } from "../../utils/learning";
import { getSelectedSchoolClass, hasPaidForSchoolClass } from "../../utils/schoolCatalogData";
import { PAYMENTS_OPEN } from "../../config/launch";
import { prefetchRouteData } from "../../utils/queryClient";
import { getUnreadCount } from "../../utils/doubtsApi";

// Replies to my doubts that I have not opened yet. Checked on arrival, on every page change and when the tab is shown again.
function useUnreadDoubts() {
  const [count, setCount] = useState(0);
  const { pathname } = useLocation();
  useEffect(() => {
    let live = true;
    const check = () => getUnreadCount().then((n) => live && setCount(n)).catch(() => {});
    check();
    const onShow = () => document.visibilityState === "visible" && check();
    const clear = () => setCount(0);
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("kanthast:doubts-seen", clear);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("kanthast:doubts-seen", clear);
    };
  }, [pathname]);
  return count;
}

const bellLabel = (n) => (n ? `Replies to my doubts, ${n} new` : "Replies to my doubts");
const Dot = ({ n }) => (n ? <b className="kb-bell-count" aria-hidden="true">{n > 9 ? "9+" : n}</b> : null);

const ITEMS = [
  ["/dashboard", "Dashboard", FiHome],
  ["/library", "Library", FiBookOpen],
  ["/doubts", "Doubts", FiHelpCircle],
  ["/practice", "Practice Studio", FiGrid],
  ["/performance", "Performance", FiBarChart2],
  ["/settings", "Settings", FiSettings],
];

// The five places a phone reaches with a thumb. "Me" also covers the pages opened from it.
const TABS = [
  ["/dashboard", "Home", FiHome, /^\/dashboard/],
  ["/library", "Library", FiBookOpen, /^\/(library|video|summary)/],
  ["/doubts", "Doubts", FiHelpCircle, /^\/doubts/],
  ["/practice", "Practice", FiGrid, /^\/practice/],
  ["/profile", "Me", FiUser, /^\/(profile|performance|settings|subscription)/],
];

const Mark = () => (
  <svg viewBox="0 0 40 40" aria-hidden="true">
    <rect x="4" y="3" width="10" height="34" rx="2" fill="#2f6bff" />
    <path d="M16 21 L28 3 H39 L25 21 Z" fill="#3b82f6" />
    <path d="M16 21 H27 L39 37 H28 Z" fill="#1d4ed8" />
  </svg>
);

function TabBar() {
  const { pathname } = useLocation();
  const active = TABS.findIndex(([, , , match]) => match.test(pathname));
  return (
    <nav className="kb-tabbar" aria-label="Main" data-liquid="" data-panel="#main-content">
      { }
      {TABS.map(([to, label, Icon], i) => (
        <Link
          key={to}
          to={to}
          aria-current={i === active ? "page" : undefined}
          onTouchStart={() => prefetchRouteData(to)}
          onClick={(event) => {
            haptic("light");
            // Tapping the tab you are on goes back to the top of it.
            if (pathname === to) {
              event.preventDefault();
              window.scrollTo({ top: 0, behavior: "smooth" });
              document.getElementById("main-content")?.scrollTo({ top: 0, behavior: "smooth" });
            }
          }}
        >
          <span data-liquid-at=""><Icon aria-hidden="true" /></span>
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** Navigation for signed-in pages: a top bar and tabs on phones, a sidebar or icon rail from 700px. */
export default function AppShell({ user, hasSubscription, onLogout }) {
  const [searching, setSearching] = useState(false);
  const unread = useUnreadDoubts();

  const rail = useSidebar();
  const openSearch = () => {
    rail.close();
    setSearching(true);
  };

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearching(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Icon-only rows name themselves on hover.
  const hint = (label) => (rail.expanded ? undefined : label);

  return (
    <>
      <aside className={`kb-side${rail.expanded ? "" : " is-collapsed"}`} {...rail.handlers}>
        <img className="kb-side-art" src={`${import.meta.env.BASE_URL}app-art/orbit.webp`} alt="" />
        <a href="/" className="kb-side-brand" aria-label="Kanthast School home">
          <Mark />
          <strong className="kb-side-label">Kanthast</strong>
          <span className="kb-side-label">School</span>
        </a>
        <div className="kb-side-tools">
          <button type="button" onClick={openSearch} aria-label="Search lessons" aria-haspopup="dialog" title={hint("Search lessons")}>
            <FiSearch aria-hidden="true" />
            <span className="kb-side-label">Search</span>
            <kbd className="kb-side-label" aria-hidden="true">⌘K</kbd>
          </button>
        </div>
        <nav data-liquid="" data-panel="#main-content" aria-label="App">
          { }
          {ITEMS.map(([to, label, Icon]) => (
            <NavLink
              key={to}
              to={to}
              className="kb-side-link"
              title={hint(label)}
              onClick={rail.auto ? rail.close : undefined}
              onMouseEnter={() => prefetchRouteData(to)}
              onFocus={() => prefetchRouteData(to)}
            >
              <Icon aria-hidden="true" />
              <span className="kb-side-label">{label}</span>
            </NavLink>
          ))}
        </nav>
        <Link to="/doubts/mine" className="kb-side-link kb-side-bell" aria-label={bellLabel(unread)} title={hint(bellLabel(unread))} onClick={rail.auto ? rail.close : undefined}>
          <FiBell aria-hidden="true" /><Dot n={unread} />
          <span className="kb-side-label">Notifications</span>
        </Link>
        <div className="kb-side-account">
          <AccountMenu
            user={user}
            hasSubscription={hasSubscription}
            onLogout={onLogout}
            side
            sidebarMode={rail.mode}
            onSidebarMode={rail.setMode}
            onOpenChange={rail.setMenuOpen}
          />
        </div>
        {/* Dynamic manages itself; the handle is for static (and for touch screens). */}
        {!rail.auto && (
          <button
            type="button"
            className="kb-side-toggle"
            onClick={rail.toggle}
            aria-expanded={rail.expanded}
            aria-label={rail.expanded ? "Collapse sidebar" : "Expand sidebar"}
            title={rail.expanded ? "Collapse sidebar" : "Expand sidebar"}
          >
            <FiChevronLeft aria-hidden="true" />
          </button>
        )}
      </aside>

      <header className="kb-topbar">
        <Link to="/dashboard" className="kb-topbar-brand" aria-label="Kanthast School dashboard">
          <Mark />
          <strong>Kanthast</strong>
          <span>School</span>
        </Link>
        <button type="button" onClick={openSearch} aria-label="Search lessons" aria-haspopup="dialog">
          <FiSearch aria-hidden="true" />
        </button>
        <Link to="/doubts/mine" aria-label={bellLabel(unread)}>
          <FiBell aria-hidden="true" /><Dot n={unread} />
        </Link>
        <AccountMenu user={user} hasSubscription={hasSubscription} onLogout={onLogout} wide={false} />
      </header>

      <TabBar />
      <PullToRefresh />

      <Modal open={searching} onClose={() => setSearching(false)} title="Search lessons">
        <LessonSearch onDone={() => setSearching(false)} />
      </Modal>
    </>
  );
}

function LessonSearch({ onDone }) {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const liveVersion = useLiveVideos();
  const classValue = getSelectedSchoolClass();
  const paid = hasPaidForSchoolClass() || !PAYMENTS_OPEN;

  const lessons = useMemo(
    () => (paid ? buildSchoolSubjects(classValue).flatMap((s) => s.videos) : []),
    // liveVersion: rebuild when the server says which lessons have video
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [classValue, paid, liveVersion]
  );
  const needle = query.trim().toLowerCase();
  const results = (needle
    ? lessons.filter((l) => `${l.title} ${l.chapter} ${l.subject}`.toLowerCase().includes(needle))
    : lessons
  ).slice(0, 6);

  // A frame later than mount, so the dialog has already noted which button to hand focus back to.
  useEffect(() => {
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);

  const go = (lesson) => {
    onDone();
    navigate(lessonHref(lesson));
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      if (results.length) setActive((i) => (i + step + results.length) % results.length);
    } else if (e.key === "Enter" && results[active]) {
      e.preventDefault();
      go(results[active]);
    }
  };

  return (
    <div className="kb-search">
      <label>
        <FiSearch aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-label="Search lessons and topics"
          aria-expanded="true"
          aria-controls="kb-search-list"
          aria-activedescendant={results[active] ? `kb-hit-${results[active].videoId}` : undefined}
          placeholder="Search lessons, topics..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
        />
      </label>
      <ul id="kb-search-list" role="listbox" aria-label="Lessons">
        {results.map((l, i) => (
          <li
            key={l.videoId}
            id={`kb-hit-${l.videoId}`}
            role="option"
            aria-selected={i === active}
            onClick={() => go(l)}
            onMouseEnter={() => setActive(i)}
          >
            <img
              src={`${import.meta.env.BASE_URL}lesson-thumbs/${l.videoId}.webp`}
              alt=""
              onError={(e) => { e.currentTarget.style.visibility = "hidden"; }}
            />
            <span>
              <strong>{l.title}</strong>
              <small>{l.subject} • {l.chapter}</small>
            </span>
          </li>
        ))}
      </ul>
      {!results.length ? <p role="status">No lesson found</p> : null}
    </div>
  );
}
