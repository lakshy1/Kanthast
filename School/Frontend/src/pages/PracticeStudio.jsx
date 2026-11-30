// pages/PracticeStudio.jsx
// Practice Studio hub — aligned with Dashboard's frosted-glass, 3-card carousel, and minimal hero design.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchPracticeStudioData } from "../utils/queryClient";
import { useReducedMotion } from "framer-motion";
import { Helmet } from "react-helmet-async";
import {
  FiZap, FiLayers, FiMic, FiArrowRight,
  FiActivity, FiChevronLeft, FiChevronRight, FiX, FiPlay
} from "react-icons/fi";
import { Accent } from "../components/ui/Brandmarks";
import "../styles/practice-studio.css";

const hasAuth = () =>
  Boolean(localStorage.getItem("kanthastSchoolToken") && localStorage.getItem("kanthastSchoolUser"));

const MODULE_META = {
  mcq: {
    label: "MCQ Practice",
    icon: FiZap,
    wellTone: "",
    cardTint: "bg-blue-50/65 border-blue-200/70 dark:bg-blue-950/45 dark:border-blue-400/20",
    to: "/practice/mcq",
  },
  flashcards: {
    label: "Flashcards",
    icon: FiLayers,
    wellTone: "is-positive",
    cardTint: "bg-emerald-50/65 border-emerald-200/70 dark:bg-emerald-950/45 dark:border-emerald-400/20",
    to: "/practice/flashcards",
  },
  viva: {
    label: "Voice Practice",
    icon: FiMic,
    wellTone: "is-caution",
    cardTint: "bg-amber-50/65 border-amber-200/70 dark:bg-amber-950/40 dark:border-amber-400/20",
    to: "/practice/voice",
  },
};

function formatRelative(iso) {
  if (!iso) return "";
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 2) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return "Yesterday";
  return `${days}d ago`;
}

// ── Reusable 3-Card Frosted-Glass Carousel (matches Dashboard) ────────────────
function StudioCarousel({ headingId, heading, items, renderItem, rightSlot = null, label }) {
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
      setActiveIndex(items.length - 1);
    } else {
      setActiveIndex(leadingIdx);
    }
  }, [items.length]);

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
    const bounded = Math.max(0, Math.min(items.length - 1, index));
    const el = cardRefs.current[bounded];
    if (!el) return;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest", inline: "start" });
  };

  return (
    <>
      <div className="db-head items-center">
        <div>
          <h2 id={headingId} className="db-h2">{heading}</h2>
        </div>
        <div className="flex items-center gap-2">
          {rightSlot}
          {canScroll && items.length > 1 ? (
            <>
              <button
                type="button"
                aria-label={`Scroll ${label} to start`}
                onClick={() => scrollToEnd("left")}
                disabled={atStart}
                className="hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/60 dark:border-white/10 bg-white/75 dark:bg-slate-900/75 text-ink backdrop-blur-md transition-colors hover:bg-white dark:hover:bg-slate-800 disabled:opacity-40"
              >
                <FiChevronLeft size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`Scroll ${label} to end`}
                onClick={() => scrollToEnd("right")}
                disabled={atEnd}
                className="hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/60 dark:border-white/10 bg-white/75 dark:bg-slate-900/75 text-ink backdrop-blur-md transition-colors hover:bg-white dark:hover:bg-slate-800 disabled:opacity-40"
              >
                <FiChevronRight size={16} aria-hidden="true" />
              </button>
            </>
          ) : null}
        </div>
      </div>

      <div
        ref={trackRef}
        role="region"
        aria-label={label}
        className="flex w-full snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-1.5 py-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item, idx) => (
          <div
            key={item.key}
            ref={(node) => { cardRefs.current[idx] = node; }}
            className="w-[82%] sm:w-[calc((100%-1rem)/2)] lg:w-[calc((100%-2rem)/3)] shrink-0 snap-start"
          >
            {renderItem(item)}
          </div>
        ))}
      </div>

      {canScroll && items.length > 1 ? (
        <div className="mt-1 flex items-center justify-center gap-2.5 sm:gap-1.5" aria-label={`${label} slide indicators`}>
          <button
            type="button"
            aria-label={`Scroll ${label} to start`}
            onClick={() => scrollToEnd("left")}
            disabled={atStart}
            className="inline-flex sm:hidden h-7 w-7 items-center justify-center rounded-full border border-white/60 dark:border-white/10 bg-white/70 dark:bg-slate-900/70 text-ink-muted backdrop-blur-md transition-colors hover:bg-white hover:text-ink dark:hover:bg-slate-800 disabled:opacity-30"
          >
            <FiChevronLeft size={13} aria-hidden="true" />
          </button>
          <div className="flex items-center gap-1.5">
            {items.map((item, idx) => (
              <button
                key={item.key}
                type="button"
                aria-label={`Go to ${item.label || idx + 1}`}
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
            aria-label={`Scroll ${label} to end`}
            onClick={() => scrollToEnd("right")}
            disabled={atEnd}
            className="inline-flex sm:hidden h-7 w-7 items-center justify-center rounded-full border border-white/60 dark:border-white/10 bg-white/70 dark:bg-slate-900/70 text-ink-muted backdrop-blur-md transition-colors hover:bg-white hover:text-ink dark:hover:bg-slate-800 disabled:opacity-30"
          >
            <FiChevronRight size={13} aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function PracticeStudio() {
  const navigate = useNavigate();
  const token = localStorage.getItem("kanthastSchoolToken") || "";
  const [historyFilter, setHistoryFilter] = useState("all");
  const [selectedSession, setSelectedSession] = useState(null);

  useEffect(() => {
    if (!selectedSession) return undefined;
    const prevBody = document.body.style.overflow;
    const prevHtml = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevBody;
      document.documentElement.style.overflow = prevHtml;
    };
  }, [selectedSession]);

  useEffect(() => {
    if (!hasAuth()) navigate("/login", { replace: true });
  }, [navigate]);

  const { data: studioData } = useQuery({
    queryKey: ["practiceStudio", token],
    queryFn: fetchPracticeStudioData,
    enabled: hasAuth(),
    staleTime: 60 * 1000,
  });

  const mcqHistory = useMemo(() => studioData?.mcqHistory || [], [studioData]);
  const mcqStats = useMemo(() => studioData?.mcqStats || [], [studioData]);
  const flashcardHistory = useMemo(() => studioData?.flashcardHistory || [], [studioData]);
  const flashcardStats = studioData?.flashcardStats || null;
  const vivaHistory = useMemo(() => studioData?.vivaHistory || [], [studioData]);
  const vivaStats = studioData?.vivaStats || null;

  const unifiedHistory = useMemo(() => {
    const items = [];

    for (const s of mcqHistory) {
      items.push({
        key: `mcq-${s._id}`,
        id: `mcq-${s._id}`,
        module: "mcq",
        subject: s.subject || "General",
        title: `${s.subject}${s.chapterNo ? ` · Ch ${s.chapterNo}` : ""}`,
        subtitle: `${s.correctCount ?? 0}/${s.totalQuestions ?? 0} correct`,
        score: Math.round(s.score ?? 0),
        date: s.completedAt || s.createdAt,
        linkTo: "/practice/mcq",
      });
    }

    for (const f of flashcardHistory) {
      if (f.status && f.status !== "completed") continue;
      items.push({
        key: `fc-${f._id}`,
        id: `fc-${f._id}`,
        module: "flashcards",
        subject: f.subject || "General",
        title: `${f.subject}${f.chapterTitle ? ` · ${f.chapterTitle}` : f.chapterNo ? ` · Ch ${f.chapterNo}` : ""}`,
        subtitle: `${f.cardsTotal ?? 0} cards · ${(f.goodCount ?? 0) + (f.easyCount ?? 0)} mastered`,
        score: Math.round(f.masteryScore ?? 0),
        date: f.completedAt || f.createdAt,
        linkTo: "/practice/flashcards",
      });
    }

    for (const v of vivaHistory) {
      items.push({
        key: `viva-${v._id}`,
        id: `viva-${v._id}`,
        module: "viva",
        subject: v.subject || "General",
        title: `${v.subject}${v.chapterTitle ? ` · ${v.chapterTitle}` : v.chapterNo ? ` · Ch ${v.chapterNo}` : ""}`,
        subtitle: `${v.ratingLabel || "Rated"} · ${v.strongCount ?? 0}/${v.totalQuestions ?? 0} strong`,
        score: Math.round(v.overallScore ?? 0),
        date: v.completedAt || v.createdAt,
        linkTo: `/practice/voice?review=${v._id}`,
      });
    }

    return items.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  }, [mcqHistory, flashcardHistory, vivaHistory]);

  const filteredHistory = useMemo(() => {
    if (historyFilter === "all") return unifiedHistory;
    return unifiedHistory.filter((item) => item.module === historyFilter);
  }, [unifiedHistory, historyFilter]);

  const latestMcq = mcqHistory[0];
  const latestFlashcard = flashcardHistory.find((f) => !f.status || f.status === "completed");
  const latestViva = vivaHistory[0];

  const totalAttemptedMcqs = mcqStats.reduce((acc, s) => acc + (s.questionsAttempted || 0), 0);
  const avgMcqMastery = mcqStats.length
    ? Math.round(mcqStats.reduce((acc, s) => acc + s.mastery, 0) / mcqStats.length)
    : 0;

  const totalSessionsAll =
    mcqHistory.length +
    flashcardHistory.filter((f) => !f.status || f.status === "completed").length +
    vivaHistory.length;

  const modeCards = useMemo(
    () => [
      {
        key: "mcq",
        label: MODULE_META.mcq.label,
        meta: MODULE_META.mcq,
        tagline: "Rapid multiple-choice drills with instant explanations.",
        badge: totalAttemptedMcqs > 0 ? `${avgMcqMastery}% avg` : null,
        latestLine: latestMcq
          ? `Last: ${latestMcq.subject} · ${Math.round(latestMcq.score ?? 0)}%`
          : "Start MCQ sprint",
      },
      {
        key: "flashcards",
        label: MODULE_META.flashcards.label,
        meta: MODULE_META.flashcards,
        tagline: "Tactile 3D recall cards tuned with SM-2 intervals.",
        badge: flashcardStats?.dueCount ? `${flashcardStats.dueCount} due` : null,
        latestLine: latestFlashcard
          ? `Last: ${latestFlashcard.subject} · ${Math.round(latestFlashcard.masteryScore ?? 0)}%`
          : "Flip a deck",
      },
      {
        key: "viva",
        label: MODULE_META.viva.label,
        meta: MODULE_META.viva,
        tagline: "Speak concepts aloud with Elena for instant feedback.",
        badge: vivaStats?.totalSessions > 0 ? `${vivaStats.avgScore}% avg` : null,
        latestLine: latestViva
          ? `Last: ${latestViva.subject} · ${vivaStats?.avgScore ?? latestViva.overallScore}%`
          : "Talk with Elena",
      },
    ],
    [totalAttemptedMcqs, avgMcqMastery, latestMcq, flashcardStats, latestFlashcard, vivaStats, latestViva]
  );

  return (
    <>
      <Helmet>
        <title>Practice Studio | Kanthast School</title>
        <meta name="description" content="Sharpen your skills with MCQ practice, flashcards and Voice Practice." />
        <meta name="robots" content="noindex, follow" />
      </Helmet>

      <div className="db is-school overflow-x-clip pb-10">
        {/* ── Minimal Hero: Heading + Recommended Beside It, KPI Row Below ─ */}
        <section className="db-hero !grid-cols-1 !gap-4" aria-labelledby="ps-title">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h1 id="ps-title" className="db-title !mt-0">
              Ready to <Accent after="">Practice</Accent>?
            </h1>

            {flashcardStats && flashcardStats.dueCount > 0 ? (
              <Link
                to="/practice/flashcards"
                className="group inline-flex items-center justify-between sm:justify-start gap-3 rounded-sheet border border-emerald-200/80 dark:border-emerald-400/25 bg-emerald-50/75 dark:bg-emerald-950/50 px-3.5 py-2 shadow-e2 backdrop-blur-xl backdrop-saturate-150 transition-colors hover:border-emerald-400/80 dark:hover:border-emerald-400/50 shrink-0"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="ps-icon-well is-positive !w-8 !h-8 shrink-0" aria-hidden="true">
                    <FiLayers size={14} />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-positive leading-none">
                      Recommended
                    </span>
                    <p className="mt-0.5 text-xs sm:text-sm font-bold text-ink truncate">
                      {flashcardStats.dueCount} Flashcard{flashcardStats.dueCount > 1 ? "s" : ""} due
                    </p>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-positive px-3 py-1 text-[11px] font-bold text-white transition-colors group-hover:bg-emerald-700">
                  <span>Review</span>
                  <FiArrowRight size={11} aria-hidden="true" />
                </span>
              </Link>
            ) : null}
          </div>

          <dl className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {[
                {
                  label: "Sessions",
                  value: totalSessionsAll,
                  icon: FiActivity,
                  tone: "bg-indigo-50/90 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300",
                },
                {
                  label: "MCQ Avg",
                  value: totalAttemptedMcqs > 0 ? `${avgMcqMastery}%` : "—",
                  icon: FiZap,
                  tone: "bg-blue-50/90 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300",
                },
                {
                  label: "Cards",
                  value: flashcardStats?.totalCardsReviewed || 0,
                  icon: FiLayers,
                  tone: "bg-emerald-50/90 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300",
                },
                {
                  label: "Voice Avg",
                  value: vivaStats?.totalSessions > 0 ? `${vivaStats.avgScore}%` : "—",
                  icon: FiMic,
                  tone: "bg-amber-50/90 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300",
                },
              ].map((stat) => {
                const StatIcon = stat.icon;
                return (
                  <div
                    key={stat.label}
                    className="flex items-center justify-between gap-2 rounded-sheet border border-white/60 dark:border-white/10 bg-white/70 dark:bg-slate-900/70 px-3.5 py-2.5 shadow-e1 backdrop-blur-xl backdrop-saturate-150"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-control ${stat.tone}`} aria-hidden="true">
                        <StatIcon size={12} />
                      </span>
                      <dt className="text-[11px] font-semibold text-ink-muted truncate">{stat.label}</dt>
                    </div>
                    <dd className="font-display text-base sm:text-lg font-extrabold leading-none text-ink tabular-nums shrink-0">
                      {stat.value}
                    </dd>
                  </div>
                );
              })}
            </dl>
        </section>

        {/* ── Study Modes (3-Card Frosted-Glass Carousel) ────────────────── */}
        <section className="db-section" aria-labelledby="ps-modes-heading">
          <StudioCarousel
            headingId="ps-modes-heading"
            heading={<>Choose your <Accent>session</Accent></>}
            items={modeCards}
            label="Study modes"
            renderItem={(card) => {
              const Icon = card.meta.icon;
              return (
                <Link to={card.meta.to} className="block group h-full">
                  <div className={`flex h-full flex-col justify-between rounded-sheet border p-5 shadow-e2 backdrop-blur-xl backdrop-saturate-150 transition-colors hover:border-brand/40 ${card.meta.cardTint}`}>
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className={`ps-icon-well ${card.meta.wellTone}`}>
                          <Icon size={20} />
                        </div>
                        {card.badge ? (
                          <span className="rounded-full border border-white/60 dark:border-white/10 bg-white/80 dark:bg-slate-900/80 px-2.5 py-0.5 text-[11px] font-bold text-brand tabular-nums">
                            {card.badge}
                          </span>
                        ) : null}
                      </div>

                      <h3 className="mt-4 font-display text-lg font-bold tracking-tight text-ink">
                        {card.label}
                      </h3>
                      <p className="mt-1 text-xs font-medium text-ink-muted leading-relaxed">
                        {card.tagline}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-black/5 pt-3 text-xs font-semibold text-ink-muted group-hover:text-ink">
                      <span className="truncate">{card.latestLine}</span>
                      <FiArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </div>
                  </div>
                </Link>
              );
            }}
          />
        </section>

        {/* ── Recent Sessions (3-Card Frosted-Glass Carousel + Tabs) ────── */}
        {unifiedHistory.length > 0 ? (
          <section className="db-section" aria-labelledby="ps-recent-heading">
            <StudioCarousel
              headingId="ps-recent-heading"
              heading={<>Recent <Accent>Sessions</Accent></>}
              items={filteredHistory.slice(0, 9)}
              label="Recent practice sessions"
              rightSlot={
                <div className="flex items-center gap-1.5 overflow-x-auto" role="group" aria-label="Filter recent sessions">
                  {[
                    { id: "all", label: `All (${unifiedHistory.length})` },
                    { id: "mcq", label: `MCQ (${mcqHistory.length})` },
                    {
                      id: "flashcards",
                      label: `Cards (${flashcardHistory.filter((f) => !f.status || f.status === "completed").length})`,
                    },
                    { id: "viva", label: `Voice (${vivaHistory.length})` },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setHistoryFilter(tab.id)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap transition-colors ${
                        historyFilter === tab.id
                          ? "bg-brand text-brand-fg border-brand"
                          : "border-white/60 dark:border-white/10 bg-white/75 dark:bg-slate-900/75 text-ink-muted backdrop-blur-md hover:bg-white dark:hover:bg-slate-800 hover:text-ink"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              }
              renderItem={(item) => {
                const meta = MODULE_META[item.module];
                const isGood = item.score >= 70;
                return (
                  <button
                    type="button"
                    onClick={() => setSelectedSession(item)}
                    className="group flex h-full w-full flex-col justify-between rounded-sheet border border-white/60 dark:border-white/10 bg-white/70 dark:bg-slate-900/70 p-4 text-left shadow-e2 backdrop-blur-xl backdrop-saturate-150 transition-colors hover:border-brand/40"
                  >
                    <div className="flex w-full items-start justify-between gap-2.5">
                      <h3 className="font-display text-sm sm:text-base font-bold leading-snug text-ink line-clamp-2">
                        {item.title}
                      </h3>
                      <span
                        className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                          isGood ? "bg-positive-soft text-positive" : "bg-caution-soft text-caution"
                        }`}
                      >
                        {item.score}%
                      </span>
                    </div>

                    <div className="mt-3 flex w-full items-center justify-between gap-2 text-xs font-medium text-ink-muted">
                      <span className="truncate">{meta.label}</span>
                      <span className="shrink-0 text-[11px] text-ink-subtle tabular-nums">
                        {formatRelative(item.date) || "Recent"}
                      </span>
                    </div>
                  </button>
                );
              }}
            />
          </section>
        ) : null}
      </div>

      {/* Tap-to-view Session Detail Modal */}
      {selectedSession ? (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/40 p-0 sm:p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ps-session-modal-title"
          onClick={() => setSelectedSession(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-sheet sm:rounded-sheet border border-white/60 dark:border-white/10 bg-white/95 dark:bg-slate-900/95 p-5 shadow-e5 backdrop-blur-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-brand">
                  {MODULE_META[selectedSession.module].label}
                </span>
                <h3 id="ps-session-modal-title" className="mt-1 font-display text-lg font-bold text-ink">
                  {selectedSession.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close session details"
                onClick={() => setSelectedSession(null)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-surface-sunken hover:text-ink"
              >
                <FiX size={16} />
              </button>
            </div>

            <div className="mt-4 space-y-3 rounded-card border border-line bg-surface-sunken/70 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-ink-muted">Score</span>
                <span className={`font-extrabold tabular-nums ${selectedSession.score >= 70 ? "text-positive" : "text-caution"}`}>
                  {selectedSession.score}%
                </span>
              </div>
              <div className="practice-progress-bar">
                <div className="practice-progress-fill" style={{ width: `${Math.max(selectedSession.score, 4)}%` }} />
              </div>
              <div className="flex items-center justify-between text-xs text-ink-muted">
                <span>Breakdown</span>
                <span className="font-semibold text-ink">{selectedSession.subtitle}</span>
              </div>
              <div className="flex items-center justify-between text-xs text-ink-muted">
                <span>Completed</span>
                <span className="font-semibold text-ink tabular-nums">
                  {formatRelative(selectedSession.date) || "Recently"}
                </span>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2.5">
              <Link
                to={selectedSession.linkTo || MODULE_META[selectedSession.module].to}
                className="inline-flex min-h-touch flex-1 items-center justify-center gap-2 rounded-control bg-brand px-4 text-xs font-bold text-brand-fg transition-colors hover:bg-brand-hover"
              >
                <FiPlay size={12} aria-hidden="true" />
                <span>{selectedSession.module === "viva" ? "Review Session" : "Practice Again"}</span>
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
