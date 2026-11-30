import { PAYMENTS_OPEN } from "../config/launch";
import useLiveVideos from "../utils/useLiveVideos";
import { createElement, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useReducedMotion } from "framer-motion";
import { FaPlay, FaArrowRight, FaFire, FaCircleCheck, FaLayerGroup, FaClock, FaFlask, FaSquareRootVariable, FaEarthAsia, FaBookOpen, FaLanguage, FaScroll, FaLaptopCode, FaGraduationCap, FaPenNib, FaMicrophoneLines, FaRobot, FaComments, FaRegFileLines, FaChevronLeft, FaChevronRight } from "react-icons/fa6";
import { Accent } from "../components/ui/Brandmarks";
import LessonNotesModal from "../components/ui/LessonNotesModal";
import { SCRIPT_COUNTS } from "../data/schoolCatalog";
import { getProfile } from "../utils/authApi";
import { useAppSettings } from "../utils/settings";
import { getLastWatched, formatRemaining } from "../utils/progress";
import {
  getSchoolCourseContent,
  getSelectedSchoolClass,
  hasPaidForSchoolClass,
} from "../utils/schoolCatalogData";

// Subject cards are typographic on purpose. They previously carried crops of
// an AI illustration (Card-Thumb-1..5.png) that contained "[cite: 1]" text
// artifacts, and School cards used per-subject hex gradients that ignored the
// theme. Name, counts and progress are the card; nothing else is needed.


// A streak only counts if the last watched day is today or yesterday;
// VideoPage writes the count but never decays it, so a lapsed streak would
// otherwise keep showing its old value.
function getStreak() {
  try {
    const streak = JSON.parse(localStorage.getItem("kanthastSchoolStreak") || "{}");
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    if (streak.lastDate !== today && streak.lastDate !== yesterday) return 0;
    return streak.count || 0;
  } catch {
    return 0;
  }
}

function readWatched() {
  try {
    return JSON.parse(localStorage.getItem("kanthastSchoolWatched") || "{}") || {};
  } catch {
    return {};
  }
}

// Rebuild the /video query string the resume pointer was saved from.
function buildResumeHref(target) {
  const params = new URLSearchParams();
  if (target.module) params.set("module", target.module);
  if (target.section) params.set("section", target.section);
  if (target.title) params.set("title", target.title);
  const durationLabel = target.durationLabel || (typeof target.duration === "string" ? target.duration : "");
  if (durationLabel) params.set("duration", durationLabel);
  if (target.subjectId) params.set("subjectId", target.subjectId);
  if (target.chapterId) params.set("chapterId", target.chapterId);
  if (target.videoId) params.set("videoId", target.videoId);
  return `/video?${params.toString()}`;
}

// Pointers saved before VideoPage renamed its meta to durationLabel carry the
// display duration ("10:51") in `duration`; normalise both forms.
function toSeconds(value) {
  if (Number.isFinite(value)) return value;
  if (typeof value !== "string" || !value.trim()) return 0;
  return value.split(":").reduce((total, part) => total * 60 + (Number(part) || 0), 0);
}

function resumeProgress(target) {
  const total = toSeconds(target?.duration);
  const position = Number(target?.seconds) || 0;
  if (!total) return null;
  return {
    percent: Math.min(100, Math.max(0, Math.round((position / total) * 100))),
    remaining: Math.max(0, total - position),
  };
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// ─── Helpers for the page ──────────────────────────────────────────────────

const SUBJECT_ICONS = [
  [/math/i, FaSquareRootVariable],
  [/social/i, FaEarthAsia],
  [/science/i, FaFlask],
  [/english/i, FaBookOpen],
  [/hindi/i, FaLanguage],
  [/sanskrit/i, FaScroll],
  [/information|computer|\bit\b/i, FaLaptopCode],
];
const iconFor = (name) => SUBJECT_ICONS.find(([re]) => re.test(name))?.[1] || FaGraduationCap;

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? "Up late" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

// Subjects with their chapters and lessons for the selected class. Only lessons with a
// video count as watchable; the rest are scripted and in production.
function buildSchoolSubjects(classValue) {
  return (getSchoolCourseContent(classValue).subjects || []).map((subject) => {
    const lessons = subject.chapters.flatMap((chapter) =>
      chapter.videos.map((v) => ({
        videoId: v._id,
        title: v.name,
        duration: v.duration || "",
        hasVideo: Boolean(v.videoLink),
        subjectId: subject._id,
        chapterId: chapter._id,
        subject: subject.name,
        chapter: chapter.name,
      }))
    );
    const real = SCRIPT_COUNTS[classValue]?.[subject.name];
    return {
      name: subject.name,
      subjectId: subject._id,
      chapters: subject.chapters,
      lessons,
      videos: lessons.filter((l) => l.hasVideo),
      scriptedChapters: real?.chapters ?? null,
      scriptedLessons: real?.lessons ?? null,
    };
  });
}

const lessonHref = (l) => {
  const params = new URLSearchParams({ module: l.subject, section: l.chapter, title: l.title, duration: l.duration });
  params.set("subjectId", l.subjectId);
  params.set("chapterId", l.chapterId);
  params.set("videoId", l.videoId);
  return `/video?${params.toString()}`;
};

// ─── Page ──────────────────────────────────────────────────────────────────

export default function Dashboard() {
  const navigate = useNavigate();
  const settings = useAppSettings();
  const classValue = getSelectedSchoolClass();
  const token = localStorage.getItem("kanthastSchoolToken") || "";
  const [resumeTarget] = useState(() => getLastWatched());
  const resume = useMemo(() => resumeProgress(resumeTarget), [resumeTarget]);
  const watched = useMemo(() => readWatched(), []);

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

  const user = useMemo(() => {
    if (profileData?.user) return profileData.user;
    try { return JSON.parse(localStorage.getItem("kanthastSchoolUser") || "null"); }
    catch { return null; }
  }, [profileData]);
  const firstName = user?.firstName || user?.name?.trim().split(/\s+/)[0] || "";
  const [activeNotesLesson, setActiveNotesLesson] = useState(null);

  // Until payments open every signed in student sees the full dashboard, as there is nothing to pay for.
  const paid = hasPaidForSchoolClass() || !PAYMENTS_OPEN;
  const liveVersion = useLiveVideos();
  const subjects = useMemo(
    () => (paid ? buildSchoolSubjects(classValue) : []),
    [classValue, paid, liveVersion]
  );

  const stats = useMemo(() => {
    const lessons = subjects.flatMap((s) => s.lessons);
    const videos = subjects.flatMap((s) => s.videos);
    const real = Object.values(SCRIPT_COUNTS[classValue] || {});
    return {
      lessons: real.reduce((n, x) => n + x.lessons, 0),
      chapters: real.reduce((n, x) => n + x.chapters, 0),
      videos,
      watchedCount: videos.filter((l) => watched[l.videoId]).length,
      nextVideo: videos.find((l) => !watched[l.videoId]) || null,
      firstLesson: lessons[0] || null,
    };
  }, [subjects, watched, classValue]);

  const streak = getStreak();
  const compact = settings.compactLayout;
  const showPercent = settings.showProgressPercent;

  let upNext = null;
  if (!paid) {
    upNext = { kind: "plan", label: "Get started", title: "Choose your class plan", meta: "Pick Class VIII, IX or X to unlock its subjects, chapters and lessons.", cta: "Choose a class", href: "/subscription" };
  } else if (resumeTarget) {
    upNext = {
      kind: "resume", label: "Continue watching", title: resumeTarget.title || "Your last lesson",
      meta: [resumeTarget.module, resumeTarget.section].filter(Boolean).join(" · "),
      extra: resume?.remaining ? formatRemaining(resume.remaining) : "", percent: resume?.percent ?? null,
      cta: "Resume", href: buildResumeHref(resumeTarget), play: true,
    };
  }

  return (
    <div className={`db is-school overflow-x-clip ${compact ? "db-compact" : ""} ${paid ? "pb-24 lg:pb-14" : ""}`}>
      <section className={`db-hero ${!upNext ? "!grid-cols-1" : ""}`} aria-labelledby="db-title">
        <div className="db-hello">
          <div className="flex flex-wrap items-center gap-3">
            <h1 id="db-title" className="db-title">
              {greeting()}
              {firstName ? <>, <Accent>{firstName}</Accent></> : <span className="bh-accent">.</span>}
            </h1>
            <div className="group relative inline-flex items-center">
              <button
                type="button"
                aria-label={streak ? `${streak}-day streak` : "0-day streak. Watch a lesson to start one."}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/60 dark:border-white/10 bg-white/75 dark:bg-slate-900/75 px-3 py-1 text-xs font-semibold text-ink-muted shadow-e1 backdrop-blur-md transition-colors hover:border-amber-300/80 hover:text-ink"
              >
                <FaFire className={streak ? "text-amber-500" : "text-ink-subtle"} aria-hidden="true" />
                <span className="tabular-nums">{streak}</span>
              </button>
              <div
                role="tooltip"
                className="pointer-events-none absolute left-1/2 top-full z-20 mt-2 w-max max-w-[220px] -translate-x-1/2 rounded-control border border-white/60 dark:border-white/10 bg-white/95 dark:bg-slate-800/95 px-3 py-2 text-xs font-medium text-ink shadow-e3 backdrop-blur-xl opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
              >
                {streak
                  ? `${streak}-day streak — come back tomorrow to keep it going.`
                  : "0-day streak — watch a lesson today to start one."}
              </div>
            </div>
          </div>
        </div>

        {upNext ? (
          <div className="db-next w-full">
            <div className="w-full rounded-card border border-white/60 dark:border-white/10 bg-white/70 dark:bg-slate-900/70 p-4 sm:p-5 shadow-e2 backdrop-blur-xl backdrop-saturate-150">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--school-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--school-ink)]">
                  {upNext.play ? <FaPlay className="h-2.5 w-2.5" aria-hidden="true" /> : <FaPenNib className="h-2.5 w-2.5" aria-hidden="true" />}
                  {upNext.label}
                </span>
                {upNext.extra ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted tabular-nums">
                    <FaClock className="h-3 w-3" aria-hidden="true" />
                    {upNext.extra}
                  </span>
                ) : null}
              </div>

              <div className="mt-3 flex items-center justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-base sm:text-lg font-bold leading-snug text-ink truncate">
                    {upNext.title}
                  </h2>
                  <p className="mt-0.5 text-xs sm:text-sm text-ink-muted truncate">
                    {upNext.meta}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`${upNext.cta}: ${upNext.title}`}
                  onClick={() => navigate(upNext.href)}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-brand-fg shadow-e1 transition-colors hover:bg-brand-hover"
                >
                  {upNext.play ? <FaPlay className="h-3.5 w-3.5 translate-x-0.5" aria-hidden="true" /> : <FaArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
                </button>
              </div>

              {upNext.percent != null ? (
                <div className="mt-3.5 flex items-center gap-2.5">
                  <div
                    className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-sunken"
                    role="progressbar"
                    aria-valuenow={upNext.percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Lesson progress"
                  >
                    <span
                      className="block h-full rounded-full bg-brand transition-[width] duration-300"
                      style={{ width: `${upNext.percent}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-ink-muted tabular-nums">
                    {upNext.percent}%
                  </span>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </section>

      {paid ? (
        <nav
          aria-label="Quick study tools"
          className="pointer-events-none fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] lg:bottom-2.5 z-30 flex justify-center px-3 sm:px-6"
        >
          <div className="pointer-events-auto grid w-full max-w-2xl grid-cols-4 gap-1 rounded-sheet border border-white/60 dark:border-white/10 bg-white/75 dark:bg-slate-900/75 p-1.5 shadow-e4 backdrop-blur-xl backdrop-saturate-150">
            {[
              { label: "Practice Studio", shortLabel: "Practice", href: "/practice", icon: FaGraduationCap, tone: "bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300" },
              { label: "Voice Viva", shortLabel: "Viva", href: "/practice/viva", icon: FaMicrophoneLines, tone: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300" },
              { label: "Ask AI", shortLabel: "Ask AI", href: "/chat", icon: FaRobot, tone: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300" },
              { label: "Class Doubts", shortLabel: "Doubts", href: "/doubts", icon: FaComments, tone: "bg-amber-50 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300" },
            ].map((tool) => {
              const ToolIcon = tool.icon;
              return (
                <button
                  key={tool.href}
                  type="button"
                  onClick={() => navigate(tool.href)}
                  className="group flex min-h-touch flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 rounded-card px-2 py-1.5 text-[11px] sm:text-xs font-semibold text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-control ${tool.tone}`} aria-hidden="true">
                    <ToolIcon className="h-3.5 w-3.5" />
                  </span>
                  <span className="sm:hidden truncate">{tool.shortLabel}</span>
                  <span className="hidden sm:inline truncate">{tool.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      ) : null}

      <section className="db-section" aria-labelledby="db-subjects">
        {!paid ? (
          <>
            <div className="db-head">
              <div>
                <h2 id="db-subjects" className="db-h2">Your <Accent>Subjects</Accent></h2>
              </div>
            </div>
            <div className="db-empty">
              <h3>Activate a class to see your subjects</h3>
              <p>Your dashboard shows the class you have chosen. Pick Class VIII, IX or X to unlock its subjects, chapters and progress.</p>
              <button type="button" className="db-btn" onClick={() => navigate("/subscription")}>Choose a class</button>
            </div>
          </>
        ) : (
          <SubjectsCarousel
            subjects={subjects}
            watched={watched}
            showPercent={showPercent}
            onSelect={(name) => navigate(`/library?subject=${encodeURIComponent(name)}`)}
          />
        )}
      </section>

      {stats.videos.length > 0 ? (
        <section className="db-section" aria-labelledby="db-recommended">
          <RecommendedCarousel
            videos={stats.videos.slice(0, 9)}
            watched={watched}
            onWatch={(l) => navigate(lessonHref(l))}
            onNotes={(l) => setActiveNotesLesson(l)}
            onOpenLibrary={() => navigate("/library")}
          />
        </section>
      ) : null}

      <LessonNotesModal
        open={Boolean(activeNotesLesson)}
        lecture={activeNotesLesson}
        moduleName={activeNotesLesson?.subject || ""}
        sectionName={activeNotesLesson?.chapter || ""}
        onWatchVideo={() => {
          if (!activeNotesLesson) return;
          const target = lessonHref(activeNotesLesson);
          setActiveNotesLesson(null);
          navigate(target);
        }}
        onClose={() => setActiveNotesLesson(null)}
      />
    </div>
  );
}

function RecommendedCarousel({ videos, watched, onWatch, onNotes, onOpenLibrary }) {
  const trackRef = useRef(null);
  const cardRefs = useRef([]);
  const reduce = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [canScroll, setCanScroll] = useState(false);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const updateScrollState = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const overflows = track.scrollWidth > track.clientWidth + 4;
    setCanScroll(overflows);
    setAtStart(track.scrollLeft <= 4);
    setAtEnd(!overflows || track.scrollLeft + track.clientWidth >= track.scrollWidth - 4);

    const trackRect = track.getBoundingClientRect();
    let leadingIdx = 0;
    let leadingDist = Infinity;
    cardRefs.current.forEach((el, idx) => {
      if (!el) return;
      const distFromStart = Math.abs(el.getBoundingClientRect().left - trackRect.left);
      if (distFromStart < leadingDist) {
        leadingDist = distFromStart;
        leadingIdx = idx;
      }
    });

    if (track.scrollLeft <= 4) {
      setActiveIndex(0);
    } else if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 4) {
      setActiveIndex(videos.length - 1);
    } else {
      setActiveIndex(leadingIdx);
    }
  }, [videos.length]);

  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(updateScrollState);
    };
    const track = trackRef.current;
    onScroll();
    track?.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      track?.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [updateScrollState]);

  const scrollToEnd = (direction) => {
    const track = trackRef.current;
    if (!track) return;
    const left = direction === "left" ? 0 : track.scrollWidth - track.clientWidth;
    track.scrollTo({ left, behavior: reduce ? "auto" : "smooth" });
  };

  const scrollToIndex = (index) => {
    const bounded = Math.max(0, Math.min(videos.length - 1, index));
    const el = cardRefs.current[bounded];
    if (!el) return;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest", inline: "start" });
  };

  return (
    <>
      <div className="db-head items-center">
        <div>
          <h2 id="db-recommended" className="db-h2">Kanthast <Accent>Recommended</Accent></h2>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="db-link mr-1" onClick={onOpenLibrary}>
            Open library <FaArrowRight aria-hidden="true" />
          </button>
          {canScroll && videos.length > 1 ? (
            <>
              <button
                type="button"
                aria-label="Scroll recommended lessons to start"
                onClick={() => scrollToEnd("left")}
                disabled={atStart}
                className="hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/60 dark:border-white/10 bg-white/75 dark:bg-slate-900/75 text-ink backdrop-blur-md transition-colors hover:bg-white dark:hover:bg-slate-800 disabled:opacity-40"
              >
                <FaChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Scroll recommended lessons to end"
                onClick={() => scrollToEnd("right")}
                disabled={atEnd}
                className="hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/60 dark:border-white/10 bg-white/75 dark:bg-slate-900/75 text-ink backdrop-blur-md transition-colors hover:bg-white dark:hover:bg-slate-800 disabled:opacity-40"
              >
                <FaChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          ) : null}
        </div>
      </div>

      <div
        ref={trackRef}
        role="region"
        aria-label="Kanthast Recommended lessons carousel"
        className="flex w-full snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-1.5 py-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {videos.map((l, idx) => {
          const done = Boolean(watched[l.videoId]);
          return (
            <div
              key={l.videoId}
              ref={(node) => { cardRefs.current[idx] = node; }}
              className="w-[82%] sm:w-[calc((100%-1rem)/2)] lg:w-[calc((100%-2rem)/3)] shrink-0 snap-start"
            >
              <article className="flex h-full flex-col justify-between rounded-sheet border border-white/60 dark:border-white/10 bg-white/70 dark:bg-slate-900/70 p-4 shadow-e2 backdrop-blur-xl backdrop-saturate-150">
                <div>
                  <div className="flex items-start justify-between gap-2.5">
                    <h3 className="font-display text-sm sm:text-base font-bold leading-snug text-ink line-clamp-2">
                      {done ? <FaCircleCheck className="mr-1.5 inline h-3.5 w-3.5 text-positive align-text-bottom" aria-hidden="true" /> : null}
                      {l.title}
                    </h3>
                    {l.duration ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-sunken/80 px-2 py-0.5 text-[11px] font-medium text-ink-muted tabular-nums">
                        <FaClock className="h-2.5 w-2.5" aria-hidden="true" />
                        {l.duration}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs font-medium text-ink-muted truncate">
                    {l.subject} · {l.chapter}
                  </p>
                </div>

                <div className="mt-3.5 flex items-center gap-2 border-t border-line/60 pt-2.5">
                  <button
                    type="button"
                    onClick={() => onWatch(l)}
                    className="inline-flex min-h-touch flex-1 items-center justify-center gap-2 rounded-control bg-brand px-3.5 text-xs font-bold text-brand-fg transition-colors hover:bg-brand-hover"
                  >
                    <FaPlay className="h-2.5 w-2.5" aria-hidden="true" />
                    {done ? "Rewatch" : "Watch"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNotes(l)}
                    aria-label={`Notes for ${l.title}`}
                    className="inline-flex min-h-touch shrink-0 items-center justify-center gap-1.5 rounded-control border border-line bg-surface-sunken/80 px-3.5 text-xs font-semibold text-ink transition-colors hover:border-brand/40 hover:bg-surface"
                  >
                    <FaRegFileLines className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                    <span>Notes</span>
                  </button>
                </div>
              </article>
            </div>
          );
        })}
      </div>

      {canScroll && videos.length > 1 ? (
        <div className="mt-1 flex items-center justify-center gap-2.5 sm:gap-1.5" aria-label="Recommended slide indicators">
          <button
            type="button"
            aria-label="Scroll recommended lessons to start"
            onClick={() => scrollToEnd("left")}
            disabled={atStart}
            className="inline-flex sm:hidden h-7 w-7 items-center justify-center rounded-full border border-white/60 dark:border-white/10 bg-white/70 dark:bg-slate-900/70 text-ink-muted backdrop-blur-md transition-colors hover:bg-white hover:text-ink dark:hover:bg-slate-800 disabled:opacity-30"
          >
            <FaChevronLeft className="h-2.5 w-2.5" aria-hidden="true" />
          </button>
          <div className="flex items-center gap-1.5">
            {videos.map((v, idx) => (
              <button
                key={v.videoId}
                type="button"
                aria-label={`Go to ${v.title}`}
                aria-current={idx === activeIndex ? "true" : undefined}
                onClick={() => scrollToIndex(idx)}
                className={`h-1.5 rounded-full transition-[width,background-color] duration-200 ${
                  idx === activeIndex ? "w-6 bg-brand" : "w-1.5 bg-line hover:bg-ink-subtle"
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            aria-label="Scroll recommended lessons to end"
            onClick={() => scrollToEnd("right")}
            disabled={atEnd}
            className="inline-flex sm:hidden h-7 w-7 items-center justify-center rounded-full border border-white/60 dark:border-white/10 bg-white/70 dark:bg-slate-900/70 text-ink-muted backdrop-blur-md transition-colors hover:bg-white hover:text-ink dark:hover:bg-slate-800 disabled:opacity-30"
          >
            <FaChevronRight className="h-2.5 w-2.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </>
  );
}

// ─── Pieces ────────────────────────────────────────────────────────────────

const SUBJECT_TONES = [
  [/math/i, { tint: "bg-blue-50/65 border-blue-200/70 dark:bg-blue-950/45 dark:border-blue-400/20", icon: "bg-blue-600 text-white dark:bg-blue-500", bar: "bg-blue-600 dark:bg-blue-400", tag: "bg-blue-100/90 text-blue-800 dark:bg-blue-900/60 dark:text-blue-200" }],
  [/science/i, { tint: "bg-emerald-50/65 border-emerald-200/70 dark:bg-emerald-950/45 dark:border-emerald-400/20", icon: "bg-emerald-600 text-white dark:bg-emerald-500", bar: "bg-emerald-600 dark:bg-emerald-400", tag: "bg-emerald-100/90 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200" }],
  [/social/i, { tint: "bg-amber-50/65 border-amber-200/70 dark:bg-amber-950/40 dark:border-amber-400/20", icon: "bg-amber-600 text-white dark:bg-amber-500", bar: "bg-amber-600 dark:bg-amber-400", tag: "bg-amber-100/90 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200" }],
  [/english/i, { tint: "bg-indigo-50/65 border-indigo-200/70 dark:bg-indigo-950/45 dark:border-indigo-400/20", icon: "bg-indigo-600 text-white dark:bg-indigo-500", bar: "bg-indigo-600 dark:bg-indigo-400", tag: "bg-indigo-100/90 text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-200" }],
  [/hindi|sanskrit/i, { tint: "bg-rose-50/65 border-rose-200/70 dark:bg-rose-950/45 dark:border-rose-400/20", icon: "bg-rose-600 text-white dark:bg-rose-500", bar: "bg-rose-600 dark:bg-rose-400", tag: "bg-rose-100/90 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200" }],
  [/information|computer|\bit\b/i, { tint: "bg-cyan-50/65 border-cyan-200/70 dark:bg-cyan-950/45 dark:border-cyan-400/20", icon: "bg-cyan-600 text-white dark:bg-cyan-500", bar: "bg-cyan-600 dark:bg-cyan-400", tag: "bg-cyan-100/90 text-cyan-800 dark:bg-cyan-900/60 dark:text-cyan-200" }],
];
const DEFAULT_TONE = { tint: "bg-white/70 border-white/60 dark:bg-slate-900/70 dark:border-white/10", icon: "bg-brand text-brand-fg", bar: "bg-brand", tag: "bg-brand-soft text-brand" };
const toneFor = (name) => SUBJECT_TONES.find(([re]) => re.test(name))?.[1] || DEFAULT_TONE;

function SubjectsCarousel({ subjects, watched, showPercent, onSelect }) {
  const trackRef = useRef(null);
  const cardRefs = useRef([]);
  const reduce = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [canScroll, setCanScroll] = useState(false);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const orderedSubjects = useMemo(
    () =>
      [...subjects].sort((a, b) => {
        const aReady = a.videos.length > 0 ? 1 : 0;
        const bReady = b.videos.length > 0 ? 1 : 0;
        return bReady - aReady;
      }),
    [subjects]
  );

  const update3D = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const overflows = track.scrollWidth > track.clientWidth + 4;
    setCanScroll(overflows);
    setAtStart(track.scrollLeft <= 4);
    setAtEnd(!overflows || track.scrollLeft + track.clientWidth >= track.scrollWidth - 4);

    const trackRect = track.getBoundingClientRect();
    const trackCenter = trackRect.left + trackRect.width / 2;
    let leadingIdx = 0;
    let leadingDist = Infinity;

    cardRefs.current.forEach((el, idx) => {
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const distFromStart = Math.abs(rect.left - trackRect.left);
      if (distFromStart < leadingDist) {
        leadingDist = distFromStart;
        leadingIdx = idx;
      }

      if (reduce || !overflows) {
        el.style.transform = "";
        return;
      }

      const cardCenter = rect.left + rect.width / 2;
      const dist = cardCenter - trackCenter;
      const norm = Math.max(-1.2, Math.min(1.2, dist / Math.max(rect.width * 1.6, 300)));
      const rotateY = -norm * 5;
      const scale = 1 - Math.min(0.03, Math.abs(norm) * 0.025);
      el.style.transform = `perspective(1200px) rotateY(${rotateY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
    });

    if (track.scrollLeft <= 4) {
      setActiveIndex(0);
    } else if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 4) {
      setActiveIndex(orderedSubjects.length - 1);
    } else {
      setActiveIndex(leadingIdx);
    }
  }, [reduce, orderedSubjects.length]);

  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update3D);
    };
    const track = trackRef.current;
    onScroll();
    track?.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      track?.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [update3D, orderedSubjects.length]);

  const scrollToIndex = (index) => {
    const bounded = Math.max(0, Math.min(orderedSubjects.length - 1, index));
    const el = cardRefs.current[bounded];
    if (!el) return;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest", inline: "start" });
  };

  const scrollToEnd = (direction) => {
    const track = trackRef.current;
    if (!track) return;
    const left = direction === "left" ? 0 : track.scrollWidth - track.clientWidth;
    track.scrollTo({ left, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <>
      <div className="db-head items-center">
        <div>
          <h2 id="db-subjects" className="db-h2">Your <Accent>Subjects</Accent></h2>
        </div>
        {canScroll && orderedSubjects.length > 1 ? (
          <div className="hidden sm:flex items-center gap-2">
            <button
              type="button"
              aria-label="Scroll subjects to start"
              onClick={() => scrollToEnd("left")}
              disabled={atStart}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/60 dark:border-white/10 bg-white/75 dark:bg-slate-900/75 text-ink backdrop-blur-md transition-colors hover:bg-white dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <FaChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Scroll subjects to end"
              onClick={() => scrollToEnd("right")}
              disabled={atEnd}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/60 dark:border-white/10 bg-white/75 dark:bg-slate-900/75 text-ink backdrop-blur-md transition-colors hover:bg-white dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <FaChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>

      <div
        ref={trackRef}
        role="region"
        aria-label="Subjects carousel"
        className="flex w-full snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-1.5 py-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ perspective: "1200px" }}
      >
        {orderedSubjects.map((subject, idx) => (
          <div
            key={subject.subjectId}
            ref={(node) => { cardRefs.current[idx] = node; }}
            className="w-[82%] sm:w-[calc((100%-1rem)/2)] lg:w-[calc((100%-2rem)/3)] shrink-0 snap-start will-change-transform"
            style={{ transformStyle: "preserve-3d" }}
          >
            <SubjectCard
              subject={subject}
              watched={watched}
              showPercent={showPercent}
              onClick={() => onSelect(subject.name)}
            />
          </div>
        ))}
      </div>

      {canScroll && orderedSubjects.length > 1 ? (
        <div className="mt-1 flex items-center justify-center gap-2.5 sm:gap-1.5" aria-label="Subject slide indicators">
          <button
            type="button"
            aria-label="Scroll subjects to start"
            onClick={() => scrollToEnd("left")}
            disabled={atStart}
            className="inline-flex sm:hidden h-7 w-7 items-center justify-center rounded-full border border-white/60 dark:border-white/10 bg-white/70 dark:bg-slate-900/70 text-ink-muted backdrop-blur-md transition-colors hover:bg-white hover:text-ink dark:hover:bg-slate-800 disabled:opacity-30"
          >
            <FaChevronLeft className="h-2.5 w-2.5" aria-hidden="true" />
          </button>
          <div className="flex items-center gap-1.5">
            {orderedSubjects.map((s, idx) => (
              <button
                key={s.subjectId}
                type="button"
                aria-label={`Go to ${s.name}`}
                aria-current={idx === activeIndex ? "true" : undefined}
                onClick={() => scrollToIndex(idx)}
                className={`h-1.5 rounded-full transition-[width,background-color] duration-200 ${
                  idx === activeIndex ? "w-6 bg-brand" : "w-1.5 bg-line hover:bg-ink-subtle"
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            aria-label="Scroll subjects to end"
            onClick={() => scrollToEnd("right")}
            disabled={atEnd}
            className="inline-flex sm:hidden h-7 w-7 items-center justify-center rounded-full border border-white/60 dark:border-white/10 bg-white/70 dark:bg-slate-900/70 text-ink-muted backdrop-blur-md transition-colors hover:bg-white hover:text-ink dark:hover:bg-slate-800 disabled:opacity-30"
          >
            <FaChevronRight className="h-2.5 w-2.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </>
  );
}

function SubjectCard({ subject, watched, showPercent, onClick }) {
  const ready = subject.videos.length;
  const done = subject.videos.filter((l) => watched[l.videoId]).length;
  const percent = ready ? Math.round((done / ready) * 100) : 0;
  const chaptersCount = subject.scriptedChapters ?? subject.chapters.length;
  const lessonsCount = subject.scriptedLessons ?? subject.lessons.length;
  const meta = `${plural(chaptersCount, "chapter")} · ${plural(lessonsCount, "lesson")}`;
  const status = ready ? `${done} of ${ready} watched` : "Browse chapters";
  const tone = toneFor(subject.name);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${subject.name}: ${meta}. ${status}.`}
      className={`group flex h-full w-full flex-col justify-between rounded-sheet border p-5 text-left shadow-e2 backdrop-blur-xl backdrop-saturate-150 transition-colors hover:border-brand/40 ${tone.tint}`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <span
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-card text-lg shadow-e1 ${tone.icon}`}
            aria-hidden="true"
          >
            {createElement(iconFor(subject.name))}
          </span>
          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${ready ? tone.tag : "bg-surface text-ink-muted border border-line"}`}>
            {ready ? `${ready} ready` : "Scripted"}
          </span>
        </div>

        <h3 className="mt-4 font-display text-lg font-bold tracking-tight text-ink">
          {subject.name}
        </h3>
        <p className="mt-1 text-xs font-medium text-ink-muted tabular-nums">
          {meta}
        </p>
      </div>

      <div className="mt-5 pt-3 border-t border-black/5 dark:border-white/10">
        {ready ? (
          <>
            <div className="flex items-center justify-between text-xs font-medium text-ink-muted tabular-nums">
              <span>{status}</span>
              {showPercent ? <span className="font-bold text-ink">{percent}%</span> : null}
            </div>
            <div
              className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/80 dark:bg-slate-800/80"
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${subject.name} progress`}
            >
              <span
                className={`block h-full rounded-full ${tone.bar}`}
                style={{ width: `${Math.max(percent, 4)}%` }}
              />
            </div>
          </>
        ) : (
          <div className="flex items-center justify-between text-xs font-semibold text-ink-muted group-hover:text-ink">
            <span>{status}</span>
            <FaArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </div>
        )}
      </div>
    </button>
  );
}
