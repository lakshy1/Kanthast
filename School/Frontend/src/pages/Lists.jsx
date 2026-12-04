import { PAYMENTS_OPEN } from "../config/launch";
import useLessonProgress from "../utils/useLessonProgress";
import useLiveVideos from "../utils/useLiveVideos";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
 
import { motion, AnimatePresence } from "framer-motion";
import { FaRegFileAlt, FaQuestionCircle, FaPlay, FaChevronRight, FaLock, FaThList, FaTimes, FaChevronDown, FaSearch, FaClock } from "react-icons/fa";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { getProfile } from "../utils/authApi";
import { useAppSettings } from "../utils/settings";
import {
  buildSchoolModules,
  getSchoolSubjectsForClass,
  getSelectedSchoolClass,
  hasPaidForSchoolClass,
  mergeSchoolClassIntoUser,
  setSelectedSchoolClass,
  schoolClassOptions,
} from "../utils/schoolCatalogData";
import PageHeader from "../components/app/PageHeader";
import { flushSync } from "react-dom";
import { slidePanel } from "../utils/slideTabs";
import Dropdown from "../components/app/Dropdown";
import { lookFor } from "../utils/subjectLooks";
import LessonNotesModal from "../components/ui/LessonNotesModal";
import { getLessonNotesAndMcqs } from "../data/lessonNotesAndMcqs";
import { chapterNoFor, hasBoardQuestions } from "../utils/boardQuestions";

// Auto-generated school lecture titles all end in "... {chapter name}" (see
// SUBJECT_TOPIC_PATTERNS in schoolCatalogData.js), which is redundant once the
// chapter is already the section heading directly above each lecture list —
// every row repeated the full chapter name back at the reader. Trims that
// trailing echo for display only; the full title is still what's stored and
// used elsewhere (video page breadcrumbs, search).
function displayLectureTitle(lectureTitle, chapterTitle) {
  if (!chapterTitle) return lectureTitle;
  const suffix = ` ${chapterTitle}`;
  if (!lectureTitle.endsWith(suffix)) return lectureTitle;
  const trimmed = lectureTitle.slice(0, -suffix.length).replace(/\s+(of|in|for|from|on)$/i, "");
  return trimmed || lectureTitle;
}

const scrollsItself = (el) => getComputedStyle(el).overflowY === "auto";

export default function Lists() {
  const settings = useAppSettings();
  const [selectedSchoolClass, setSelectedSchoolClassState] = useState(() => getSelectedSchoolClass());
  const [activeTab, setActiveTab] = useState("Science");
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [activeSection, setActiveSection] = useState(null);
  const [isSectionsOpen, setIsSectionsOpen] = useState(false);
  const [activeNotesContext, setActiveNotesContext] = useState(null);
  const token = localStorage.getItem("kanthastSchoolToken") || "";
  const { data: profileData } = useQuery({
    queryKey: ["profile", token],
    queryFn: () => getProfile(token),
    enabled: Boolean(token),
  });
  useEffect(() => {
    if (profileData?.user) {
      localStorage.setItem("kanthastSchoolUser", JSON.stringify(profileData.user));
    }
  }, [profileData]);
  const [watched, setWatched] = useState(() => {
    try { return JSON.parse(localStorage.getItem("kanthastSchoolWatched") || "{}"); }
    catch { return {}; }
  });

  const sectionRefs = useRef({});
  const leftColRef = useRef(null);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  // Capture deep-link params once at mount — cleared after use so re-renders don't re-apply
  const deepSubject = useRef(searchParams.get("subject"));
  const deepChapter = useRef(searchParams.get("chapter"));
  const compact = settings.compactLayout;
  const isLoggedIn = Boolean(localStorage.getItem("kanthastSchoolToken"));
  // The first two lessons of every chapter are free for any signed in student.
  const FREE_LESSONS_PER_CHAPTER = 2;

  const hasSubscription = useMemo(() => hasPaidForSchoolClass(), [profileData]);

  const synced = useLessonProgress();
  useEffect(() => {
    if (synced) setWatched(JSON.parse(localStorage.getItem("kanthastSchoolWatched") || "{}"));
  }, [synced]);
  useEffect(() => {
    function syncWatched() {
      if (document.visibilityState === "visible") {
        try { setWatched(JSON.parse(localStorage.getItem("kanthastSchoolWatched") || "{}")); }
        catch { return; }
      }
    }
    document.addEventListener("visibilitychange", syncWatched);
    return () => document.removeEventListener("visibilitychange", syncWatched);
  }, []);

  // The catalog is built in the browser from the class curriculum, so it is never "loading".
  const liveVersion = useLiveVideos();
  const dbModules = useMemo(
    () => buildSchoolModules(selectedSchoolClass),
    // liveVersion: rebuild when the server says which lessons have video
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedSchoolClass, liveVersion]
  );

  // Most of the catalogue is still being recorded. By default show only lessons that can be watched;
  // "All lessons" shows the planned ones too. A class with nothing live yet shows everything.
  const liveCount = useMemo(
    () => Object.values(dbModules).reduce((n, m) => n + m.sections.reduce((k, sec) => k + sec.lectures.filter((l) => l.videoLink).length, 0), 0),
    [dbModules]
  );
  const readyOnly = !showAll && liveCount > 0;
  const viewModules = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(dbModules).map(([name, module]) => {
          // `order` is the lesson's place in its chapter, which the free-lesson rule counts from.
          const sections = module.sections
            .map((sec) => {
              const lectures = sec.lectures.map((lecture, order) => ({ ...lecture, order })).filter((lecture) => !readyOnly || lecture.videoLink);
              const ready = lectures.filter((l) => l.videoLink).length;
              return { ...sec, lectures, total: readyOnly ? `${ready} ${ready === 1 ? "lesson" : "lessons"} ready` : sec.total };
            })
            .filter((sec) => sec.lectures.length > 0);
          const ready = sections.reduce((n, sec) => n + sec.lectures.filter((l) => l.videoLink).length, 0);
          return [name, { ...module, sections, readyCount: ready }];
        })
      ),
    [dbModules, readyOnly]
  );

  const trimmedQuery = query.trim();
  const searching = trimmedQuery.length > 0;

  // Client-side search across every subject and chapter already loaded.
  // Keeps each lecture's original index so lock rules match the normal view.
  const searchResults = useMemo(() => {
    if (!searching) return [];
    const needle = trimmedQuery.toLowerCase();
    const groups = [];
    for (const [moduleName, module] of Object.entries(viewModules)) {
      for (const sec of module.sections || []) {
        const matches = [];
        sec.lectures.forEach((lecture) => {
          if (lecture.title.toLowerCase().includes(needle)) matches.push({ lecture, lectureIndex: lecture.order });
        });
        if (matches.length) groups.push({ moduleName, sec, matches });
      }
    }
    return groups;
  }, [viewModules, searching, trimmedQuery]);

  const searchMatchCount = useMemo(
    () => searchResults.reduce((sum, group) => sum + group.matches.length, 0),
    [searchResults]
  );

  useEffect(() => {
    setSelectedSchoolClassState(getSelectedSchoolClass());
  }, [profileData]);

  const tabs = useMemo(() => Object.keys(viewModules), [viewModules]);
  // the app's own chapter list for this subject, to find a library chapter's number for its board questions
  const curriculumChapters = (getSchoolSubjectsForClass(selectedSchoolClass).find((sub) => sub.name === activeTab)?.chapters || []).map((title, i) => ({ no: i + 1, title }));
  const activeModule = useMemo(
    () => viewModules[activeTab] || viewModules[tabs[0]] || { totalDuration: "--:--", sections: [] },
    [activeTab, viewModules, tabs]
  );

  const activeSectionTitle = useMemo(() => {
    const sec = activeModule.sections.find((s) => s.id === activeSection);
    return sec?.title ?? "Chapters";
  }, [activeModule.sections, activeSection]);


  useEffect(() => {
    if (!tabs.length) return;
    // If a deep-link subject was passed, jump to it; otherwise fall back to first tab
    if (deepSubject.current && tabs.includes(deepSubject.current)) {
      setActiveTab(deepSubject.current);
      deepSubject.current = null; // apply only once
      setSearchParams({}, { replace: true }); // clean URL
    } else if (!tabs.includes(activeTab)) {
      setActiveTab(tabs[0]);
    }
  }, [tabs]);

  // Reset scroll + active section when tab changes
  useEffect(() => {
    if (leftColRef.current) leftColRef.current.scrollTop = 0;
    setActiveSection(activeModule.sections[0]?.id ?? null);
  }, [activeTab, activeModule]);

  // After tab + sections settle, scroll to the deep-link chapter if one was passed
  useEffect(() => {
    const chId = deepChapter.current;
    if (!chId || !activeModule.sections.length) return;
    const sec = activeModule.sections.find((s) => s.id === chId);
    if (!sec) return;
    deepChapter.current = null; // apply only once
    const t = setTimeout(() => {
      setActiveSection(sec.id);
      jumpTo(sec.id);
    }, 350); // wait for DOM + scroll reset from above effect
    return () => clearTimeout(t);
  }, [activeModule.sections]);

  // Highlights the chapter being read. The lesson panel is the scroller on laptops, the page on phones.
  useEffect(() => {
    const container = leftColRef.current;
    if (!container || !activeModule.sections.length) return;

    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = Object.keys(sectionRefs.current).find(
              (k) => sectionRefs.current[k] === entry.target
            );
            if (id) setActiveSection(id);
          }
        });
      },
      { root: scrollsItself(container) ? container : null, rootMargin: "-40px 0px -70% 0px", threshold: 0 }
    );

    const refs = sectionRefs.current;
    Object.values(refs).forEach((el) => { if (el) obs.observe(el); });

    // The last chapter is too short to reach the band above, so mark it active once scrolled to the end.
    const ownScroll = scrollsItself(container);
    const scroller = ownScroll ? container : window;
    const onScroll = () => {
      const el = ownScroll ? container : document.documentElement;
      if (el.scrollHeight - el.scrollTop - el.clientHeight > 4) return;
      const ids = Object.keys(sectionRefs.current).filter((k) => sectionRefs.current[k]);
      const lastId = activeModule.sections.map((s) => s.id).filter((id) => ids.includes(id)).pop();
      if (lastId) setActiveSection(lastId);
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      obs.disconnect();
      scroller.removeEventListener("scroll", onScroll);
    };
  }, [activeModule, searching]);

  // Keeps the highlighted chapter in view in the left index, scrolling only that list.
  const indexRef = useRef(null);
  useEffect(() => {
    const list = indexRef.current;
    const btn = list?.querySelector('[aria-current="true"]');
    if (!btn || list.scrollHeight <= list.clientHeight) return;
    const top = btn.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
    if (top < list.scrollTop || top + btn.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTo({ top: top - (list.clientHeight - btn.offsetHeight) / 2, behavior: "smooth" });
    }
  }, [activeSection]);

  // Brings a chapter heading to the top of whatever is scrolling.
  const jumpTo = (sectionId) => {
    const target = sectionRefs.current[sectionId];
    const container = leftColRef.current;
    if (!target || !container) return;
    if (!scrollsItself(container)) {
      target.scrollIntoView({ behavior: "smooth" });
      return;
    }
    // Stop short by the pane's top margin, so the card's edge and corners stay in view.
    const offset = target.getBoundingClientRect().top - container.getBoundingClientRect().top - parseFloat(getComputedStyle(container).paddingTop);
    container.scrollTo({ top: container.scrollTop + offset, behavior: "smooth" });
  };

  const openLectureResource = (resourceType, moduleName, sectionTitle, lecture) => {
    const params = new URLSearchParams({
      module: moduleName,
      section: sectionTitle,
      title: lecture.title,
      duration: lecture.duration,
    });
    if (lecture.subjectId) params.set("subjectId", lecture.subjectId);
    if (lecture.chapterId) params.set("chapterId", lecture.chapterId);
    if (lecture.videoId) params.set("videoId", lecture.videoId);
    navigate(`/${resourceType}?${params.toString()}`);
  };

  const handleSchoolClassChange = (nextClass) => {
    setSelectedSchoolClass(nextClass);
    mergeSchoolClassIntoUser(nextClass);
    setSelectedSchoolClassState(nextClass);
  };

  const getLectureAccess = (sectionId, lecture, lectureIndex) => {
    // Before payments open there is nothing to buy: signing in is the only gate.
    if (!PAYMENTS_OPEN && !hasSubscription) {
      return {
        notesLocked: !isLoggedIn,
        videoLocked: !isLoggedIn,
        lockedTarget: "/login",
        lockedMessage: "Log in to watch. Every lesson is free until payments open.",
        lockBadge: "Log in to open",
        lockReason: "locked, log in required",
      };
    }
    if (hasSubscription) {
      return {
        notesLocked: false,
        videoLocked: false,
        lockedTarget: "/subscription",
        lockedMessage: "Subscribe to access all the content",
        lockBadge: "Premium",
        lockReason: "locked, premium",
      };
    }

    const isWithinFreeLimit = lectureIndex < FREE_LESSONS_PER_CHAPTER;
    const lockedTarget = isLoggedIn ? "/subscription" : "/login";
    const lockedMessage = isLoggedIn
      ? "Free access covers the first two lessons of every chapter. Subscribe to unlock the rest."
      : "Log in to open the first two lessons of every chapter.";

    return {
      notesLocked: !isLoggedIn || !isWithinFreeLimit,
      videoLocked: !isLoggedIn || !isWithinFreeLimit,
      lockedTarget,
      lockedMessage,
      lockBadge: isLoggedIn ? "Premium" : "Log in to open",
      lockReason: isLoggedIn ? "locked, premium" : "locked, log in required",
    };
  };

  // One lecture row. The title is a real <button> whose ::after stretches over
  // the whole row, so a click anywhere opens the lecture, while the action
  // buttons sit above it (z-10) as siblings — no nested interactive elements,
  // and every control stays in the tab order.
  const renderLectureRow = (moduleName, sec, lecture, lectureIndex) => {
    const access = getLectureAccess(sec.id, lecture, lectureIndex);
    const title = displayLectureTitle(lecture.title, sec.title);
    const comingSoon = !lecture.videoLink;
    const metaId = `lecture-meta-${sec.id}-${lectureIndex}`.replace(/[^a-zA-Z0-9_-]/g, "-");
    const stateText = (locked, extra) =>
      [locked ? access.lockReason : "", extra].filter(Boolean).join(", ");
    const withState = (verb, locked, extra) => {
      const state = stateText(locked, extra);
      return `${verb} ${title}${state ? ` (${state})` : ""}`;
    };
    const openVideo = () =>
      access.videoLocked ? navigate(access.lockedTarget) : openLectureResource("video", moduleName, sec.title, lecture);
    // A lesson that is not recorded yet has nothing to open: no title link, no MCQ, notes or play buttons.
    const hasMcqs = !comingSoon && getLessonNotesAndMcqs({ videoId: lecture.videoId, title: lecture.title, section: sec.title, module: moduleName }).mcqs.length > 0;

    return (
      <div
        key={`${moduleName}-${sec.id}-${lecture.title}-${lectureIndex}`}
        className={`lib-row${comingSoon ? " is-soon" : ""}`}
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <div className="flex min-w-0 items-center gap-3 pr-2">
            {/* A single frame from the lesson. Decorative: the title next to it says what the lesson is. */}
            <span className={`lib-thumb${comingSoon ? " is-soon" : ""}`} aria-hidden="true">
              {!comingSoon && (
                <img
                  src={`${import.meta.env.BASE_URL}lesson-thumbs/${lecture.videoId}.webp`}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  onError={(event) => {
                    event.currentTarget.style.visibility = "hidden";
                  }}
                />
              )}
              <i>{comingSoon ? <FaClock /> : <FaPlay />}</i>
            </span>
            <div className="min-w-0">
            {comingSoon ? (
              <p className="lib-title text-ink-muted" aria-describedby={metaId}>{title}</p>
            ) : (
              <button
                type="button"
                onClick={openVideo}
                aria-describedby={metaId}
                className="lib-title after:absolute after:inset-0 after:rounded-card"
              >
                {title}
              </button>
            )}
            <p id={metaId} className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-subtle tabular-nums">
              <span>{lecture.duration}</span>
              {comingSoon && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Coming soon</span>
                </>
              )}
              {access.videoLocked && !comingSoon && (
                <span className="inline-flex items-center gap-1 rounded-full bg-caution-soft px-2 py-0.5 text-mini font-semibold text-caution">
                  <FaLock aria-hidden="true" className="text-micro" />
                  {access.lockBadge}
                </span>
              )}
            </p>
            </div>
          </div>
          {!comingSoon && (
          <div className="relative z-10 flex items-center gap-1.5 md:gap-2 shrink-0">
            {hasMcqs && (
            <ActionButton
              label="MCQ"
              ariaLabel={withState("Practice MCQs for", access.notesLocked)}
              icon={<FaQuestionCircle />}
              locked={access.notesLocked}
              lockedMessage={access.lockedMessage}
              onClick={() =>
                setActiveNotesContext({
                  lecture,
                  moduleName,
                  sectionName: sec.title,
                  tab: "mcq",
                })
              }
              onLockedClick={() => navigate(access.lockedTarget)}
            />
            )}
            <ActionButton
              label="Notes"
              ariaLabel={withState("Notes for", access.notesLocked)}
              icon={<FaRegFileAlt />}
              locked={access.notesLocked}
              lockedMessage={access.lockedMessage}
              onClick={() =>
                setActiveNotesContext({
                  lecture,
                  moduleName,
                  sectionName: sec.title,
                })
              }
              onLockedClick={() => navigate(access.lockedTarget)}
            />
            <ActionButton
              label="Video"
              ariaLabel={withState("Play", access.videoLocked)}
              icon={<FaPlay />}
              locked={access.videoLocked}
              lockedMessage={access.lockedMessage}
              watched={Boolean(lecture.videoId && watched[lecture.videoId])}
              onClick={() => openLectureResource("video", moduleName, sec.title, lecture)}
              onLockedClick={() => navigate(access.lockedTarget)}
            />
          </div>
          )}
        </div>
      </div>
    );
  };

  // Later in the list slides in from the right, earlier from the left, like the other tabs.
  const slideLessons = (options, from, to, change) => {
    const at = (value) => options.findIndex((option) => option.value === value);
    slidePanel({ panel: ".lib-panes", direction: at(to) > at(from) ? "next" : "prev", update: () => flushSync(change) });
  };

  const sheetRowClass = (isActive) =>
    `w-full min-h-touch flex items-center justify-between text-left px-4 py-3 rounded-control font-semibold transition-colors duration-base ease-brand border ${
      isActive
        ? "bg-brand-soft text-brand border-brand/35"
        : "border-transparent text-ink-muted hover:bg-surface-sunken hover:text-ink"
    }`;

  return (
    <div className={`dash lib${compact ? " is-compact" : ""}`}>
      <PageHeader title="Your" accent="Library." subtitle={readyOnly ? `${liveCount} ${liveCount === 1 ? "lesson is" : "lessons are"} ready to watch. More are recorded every week.` : "Every planned lesson. Only the ones marked with a video can be opened yet."}>
        {tabs.length > 0 && (
          <div className="pg-search">
            <FaSearch aria-hidden="true" />
            <input
              type="search"
              aria-label="Search lectures"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Escape") setQuery(""); }}
              placeholder="Search lectures..."
              autoComplete="off"
              className="[&::-webkit-search-cancel-button]:appearance-none"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label="Clear search">
                <FaTimes aria-hidden="true" />
              </button>
            )}
          </div>
        )}
        {liveCount > 0 && (
          <div role="group" aria-label="Which lessons to show" className="lib-view">
            <button type="button" aria-pressed={!showAll} onClick={() => setShowAll(false)}>Ready to watch</button>
            <button type="button" aria-pressed={showAll} onClick={() => setShowAll(true)}>All lessons</button>
          </div>
        )}
        <Dropdown
          label="Class"
          value={selectedSchoolClass}
          options={schoolClassOptions}
          onChange={(next) => slideLessons(schoolClassOptions, selectedSchoolClass, next, () => handleSchoolClassChange(next))}
        />
        {tabs.length > 0 && (
          <Dropdown
            label="Subject"
            value={tabs.includes(activeTab) ? activeTab : tabs[0]}
            options={tabs.map((tab) => {
              const [, tone, icon] = lookFor(tab);
              return { value: tab, label: tab, hint: readyOnly ? `${viewModules[tab].readyCount} ready` : dbModules[tab].totalDuration, tone, icon };
            })}
            onChange={(next) => slideLessons(tabs.map((value) => ({ value })), activeTab, next, () => { setActiveTab(next); setQuery(""); })}
          />
        )}
      </PageHeader>

      {!tabs.length ? (
        <div className="kb-card kb-panel">
          <p>No lessons available for this class yet.</p>
        </div>
      ) : !searching && activeModule.sections.length === 0 ? (
        <div className="kb-card kb-panel">
          <p>No {activeTab} lessons are ready to watch yet.</p>
          <button type="button" className="kb-btn" onClick={() => setShowAll(true)}>See all lessons</button>
        </div>
      ) : searching ? (
        <div className="lib-results">
          <p aria-live="polite">
            {searchMatchCount
              ? `${searchMatchCount} ${searchMatchCount === 1 ? "lecture matches" : "lectures match"} “${trimmedQuery}”`
              : `No lectures match “${trimmedQuery}”.`}
          </p>
          {searchMatchCount === 0 && (
            <button type="button" onClick={() => setQuery("")} className="kb-btn">
              Clear search
            </button>
          )}
          {searchResults.map(({ moduleName, sec, matches }) => (
            <section key={`search-${moduleName}-${sec.id}`} className="kb-card lib-chapter">
              <h2><span>{moduleName} ›</span> {sec.title}</h2>
              {matches.map(({ lecture, lectureIndex }) => renderLectureRow(moduleName, sec, lecture, lectureIndex))}
            </section>
          ))}
        </div>
      ) : (
        <div className="lib-panes">
          <nav aria-label="Chapters" className="kb-card lib-index">
            <p>Chapters</p>
            <ol ref={indexRef} data-liquid="">
              {activeModule.sections.map((sec, index) => (
                <li key={`jump-${sec.id}`}>
                  <button type="button" onClick={() => jumpTo(sec.id)} aria-current={activeSection === sec.id ? "true" : undefined}>
                    <i aria-hidden="true">{index + 1}</i>
                    <span>{sec.title}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>

          <div className="lib-lessons">
            {/* The list is the scroller on laptops, so it is keyed to the refs that track and jump. */}
            <div ref={leftColRef} className="lib-scroll" tabIndex={-1} aria-label={`${activeTab} lessons`}>
              {activeModule.sections.map((sec) => (
                <section key={sec.id} ref={(el) => { sectionRefs.current[sec.id] = el; }} className="kb-card lib-chapter">
                  <h2>
                    {sec.title} <span>{sec.total}</span>
                    {hasBoardQuestions(selectedSchoolClass, activeTab) && (
                      <Link className="lib-qna" to={`/practice/questions?class=${selectedSchoolClass}&subject=${encodeURIComponent(activeTab)}&chapter=${chapterNoFor(curriculumChapters, sec.title)}`}>Board questions</Link>
                    )}
                  </h2>
                  {sec.lectures.map((lecture, lectureIndex) => renderLectureRow(activeTab, sec, lecture, lectureIndex))}
                </section>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Mobile: chapters pill + its bottom sheet ── */}
      {tabs.length > 0 && !searching && (
        <>
          {/* Chapters floating pill (right) — hidden while the sheet is open */}
          <AnimatePresence>
            {!isSectionsOpen && (
              <motion.button
                key="chapters-pill"
                type="button"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.2 }}
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => setIsSectionsOpen(true)}
                aria-haspopup="dialog"
                aria-label={`Jump to chapter. Current: ${activeSectionTitle}`}
                // bottom-24 (96px) clears the mobile dock's own height (64px)
                // plus its scrim and safe-area padding with room to spare —
                // the old 4.75rem (76px) sat inside that zone and got clipped
                // by the dock painting over it.
                style={{ bottom: "calc(6rem + env(safe-area-inset-bottom, 0px))" }}
                className="fixed right-4 z-30 lg:hidden flex min-h-touch items-center gap-2 rounded-full bg-surface-raised border border-line shadow-e4 px-4 py-2.5 text-ink font-semibold text-sm"
              >
                <FaThList aria-hidden="true" className="text-brand text-sm shrink-0" />
                <span className="max-w-[140px] truncate">{activeSectionTitle}</span>
                <FaChevronDown aria-hidden="true" className="text-ink-subtle text-xs shrink-0" />
              </motion.button>
            )}
          </AnimatePresence>

          {/* Chapters bottom sheet */}
          <AnimatePresence>
            {isSectionsOpen && (
              <>
                {/* Backdrop */}
                <motion.div
                  key="chapters-backdrop"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="fixed inset-0 bg-scrim/45 z-40 lg:hidden"
                  onClick={() => setIsSectionsOpen(false)}
                />

                {/* Sheet */}
                <motion.div
                  key="chapters-sheet"
                  role="dialog"
                  aria-label="Jump to chapter"
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  exit={{ y: "100%" }}
                  transition={{ type: "spring", stiffness: 320, damping: 32 }}
                  className="fixed bottom-0 left-0 right-0 z-50 lg:hidden rounded-t-sheet bg-surface-raised shadow-e5 max-h-[70vh] flex flex-col"
                >
                  {/* Drag handle */}
                  <div className="flex justify-center pt-3 pb-1 shrink-0">
                    <div className="w-10 h-1 rounded-full bg-line-strong" />
                  </div>

                  {/* Header */}
                  <div className="flex items-center justify-between px-5 py-3 border-b border-line shrink-0">
                    <p className="text-base font-bold text-ink">Jump to chapter</p>
                    <button
                      type="button"
                      onClick={() => setIsSectionsOpen(false)}
                      aria-label="Close"
                      className="h-touch w-touch rounded-full bg-surface-sunken flex items-center justify-center text-ink-muted hover:text-ink transition"
                    >
                      <FaTimes aria-hidden="true" className="text-sm" />
                    </button>
                  </div>

                  {/* Chapters list */}
                  <div
                    className="overflow-y-auto px-3 py-3 space-y-0.5"
                    style={{ paddingBottom: "calc(4.5rem + env(safe-area-inset-bottom))" }}
                  >
                    {activeModule.sections.map((sec) => {
                      const isActive = activeSection === sec.id;
                      return (
                        <button
                          key={`mobile-jump-${sec.id}`}
                          type="button"
                          onClick={() => { jumpTo(sec.id); setIsSectionsOpen(false); }}
                          aria-current={isActive ? "true" : undefined}
                          className={sheetRowClass(isActive)}
                        >
                          <span className="text-base leading-snug pr-2">{sec.title}</span>
                          <FaChevronRight
                            aria-hidden="true"
                            className={`text-xs shrink-0 transition-colors ${isActive ? "text-brand" : "text-ink-subtle"}`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </>
      )}

      <LessonNotesModal
        open={Boolean(activeNotesContext)}
        lecture={activeNotesContext?.lecture}
        moduleName={activeNotesContext?.moduleName}
        sectionName={activeNotesContext?.sectionName}
        initialTab={activeNotesContext?.tab}
        onWatchVideo={() => {
          if (!activeNotesContext) return;
          const { moduleName, sectionName, lecture } = activeNotesContext;
          setActiveNotesContext(null);
          openLectureResource("video", moduleName, sectionName, lecture);
        }}
        onClose={() => setActiveNotesContext(null)}
      />
    </div>
  );
}

function ActionButton({ icon, label, ariaLabel, onClick, locked = false, onLockedClick, watched = false, lockedMessage = "Subscribe to access all the content" }) {
  return (
    <div className="relative group/lock">
      <motion.button
        whileHover={locked ? undefined : { scale: 1.06, y: -1 }}
        whileTap={locked ? undefined : { scale: 0.95 }}
        onClick={locked ? onLockedClick : onClick}
        className={`relative h-touch w-touch rounded-full border transition-colors duration-fast ease-brand flex items-center justify-center ${
          locked
            ? "border-line bg-surface-sunken text-ink-subtle"
            : watched
            ? "border-positive/35 bg-positive-soft text-positive hover:border-positive"
            : "border-line-strong bg-surface text-ink-muted hover:text-ink hover:border-ink-subtle"
        }`}
        aria-label={ariaLabel || label}
        title={locked ? lockedMessage : label}
        type="button"
      >
        <span aria-hidden="true">{icon}</span>
        {locked && (
          <span aria-hidden="true" className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-caution text-ink-inverse text-micro grid place-items-center">
            <FaLock />
          </span>
        )}
      </motion.button>
      {locked && (
        <span aria-hidden="true" className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-control bg-ink px-2 py-1 text-micro text-ink-inverse opacity-0 group-hover/lock:opacity-100 transition">
          {lockedMessage}
        </span>
      )}
    </div>
  );
}
