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
  FiActivity, FiChevronLeft, FiChevronRight
} from "react-icons/fi";
import { Accent } from "../components/ui/Brandmarks";
import { BarChart } from "../components/ui/BarChart";
import { SegmentedControl } from "../lib/chart-primitives";
import "../styles/practice-studio.css";

const hasAuth = () =>
  Boolean(localStorage.getItem("kanthastSchoolToken") && localStorage.getItem("kanthastSchoolUser"));

const MODULE_META = {
  mcq: {
    label: "MCQ Practice",
    icon: FiZap,
    wellTone: "",
    cardTint: "bg-blue-50/65 border-blue-200/70",
    to: "/practice/mcq",
  },
  flashcards: {
    label: "Flashcards",
    icon: FiLayers,
    wellTone: "is-positive",
    cardTint: "bg-emerald-50/65 border-emerald-200/70",
    to: "/practice/flashcards",
  },
  viva: {
    label: "Voice Practice",
    icon: FiMic,
    wellTone: "is-caution",
    cardTint: "bg-amber-50/65 border-amber-200/70",
    to: "/practice/voice",
  },
};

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
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/60 bg-white/75 text-ink backdrop-blur-md transition-colors hover:bg-white disabled:opacity-40"
              >
                <FiChevronLeft size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`Scroll ${label} to end`}
                onClick={() => scrollToEnd("right")}
                disabled={atEnd}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/60 bg-white/75 text-ink backdrop-blur-md transition-colors hover:bg-white disabled:opacity-40"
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
        <div className="mt-1 flex items-center justify-center gap-1.5" aria-label={`${label} slide indicators`}>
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
      ) : null}
    </>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function PracticeStudio() {
  const navigate = useNavigate();
  const token = localStorage.getItem("kanthastSchoolToken") || "";
  const [historyFilter, setHistoryFilter] = useState("all");
  const [chartPage, setChartPage] = useState(0);
  const [chartVariant, setChartVariant] = useState("grouped");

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

  const subjectChartData = useMemo(() => {
    const bySubject = new Map();
    for (const item of filteredHistory) {
      const subj = item.subject || "General";
      const bucket = bySubject.get(subj) || {
        label: subj,
        mcqSum: 0, mcqCount: 0,
        fcSum: 0, fcCount: 0,
        vivaSum: 0, vivaCount: 0,
      };
      if (item.module === "mcq") {
        bucket.mcqSum += item.score;
        bucket.mcqCount += 1;
      } else if (item.module === "flashcards") {
        bucket.fcSum += item.score;
        bucket.fcCount += 1;
      } else if (item.module === "viva") {
        bucket.vivaSum += item.score;
        bucket.vivaCount += 1;
      }
      bySubject.set(subj, bucket);
    }
    return Array.from(bySubject.values()).map((b) => ({
      label: b.label,
      mcq: b.mcqCount ? Math.round(b.mcqSum / b.mcqCount) : 0,
      flashcards: b.fcCount ? Math.round(b.fcSum / b.fcCount) : 0,
      viva: b.vivaCount ? Math.round(b.vivaSum / b.vivaCount) : 0,
    }));
  }, [filteredHistory]);

  const chartPageSize = 6;
  const totalChartPages = Math.max(1, Math.ceil(subjectChartData.length / chartPageSize));
  const safeChartPage = Math.min(chartPage, totalChartPages - 1);
  const chartWindow = useMemo(() => {
    const start = safeChartPage * chartPageSize;
    return subjectChartData.slice(start, start + chartPageSize);
  }, [subjectChartData, safeChartPage]);

  const activeSeries = useMemo(() => {
    const all = [
      { key: "mcq", label: "MCQ Practice", color: "#2563eb" },
      { key: "flashcards", label: "Flashcards", color: "#059669" },
      { key: "viva", label: "Voice Practice", color: "#d97706" },
    ];
    if (historyFilter === "all") return all;
    return all.filter((s) => s.key === historyFilter);
  }, [historyFilter]);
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

      <div className="db is-school overflow-x-hidden pb-10">
        {/* ── Minimal Hero + Compact Bento Widgets Directly Below ────────── */}
        <section className="db-hero !grid-cols-1 !gap-3" aria-labelledby="ps-title">
          <div className="db-hello">
            <h1 id="ps-title" className="db-title">
              Ready to <Accent after="">Practice</Accent>?
            </h1>
          </div>

          <div className="w-full space-y-2.5">
            {flashcardStats && flashcardStats.dueCount > 0 ? (
              <Link
                to="/practice/flashcards"
                className="group flex items-center justify-between gap-3 rounded-sheet border border-white/60 bg-emerald-50/70 px-3.5 py-2 shadow-e1 backdrop-blur-xl backdrop-saturate-150 transition-colors hover:border-emerald-300/80"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="ps-icon-well is-positive !w-7 !h-7 shrink-0" aria-hidden="true">
                    <FiLayers size={13} />
                  </span>
                  <p className="text-xs font-bold text-ink truncate">
                    <span className="text-positive uppercase tracking-wider text-[10px] mr-1.5">Recommended ·</span>
                    {flashcardStats.dueCount} Flashcard{flashcardStats.dueCount > 1 ? "s" : ""} due
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-positive px-2.5 py-0.5 text-[11px] font-bold text-white transition-colors group-hover:bg-emerald-700">
                  <span>Review</span>
                  <FiArrowRight size={10} aria-hidden="true" />
                </span>
              </Link>
            ) : null}

            <dl className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {[
                {
                  label: "Sessions",
                  value: totalSessionsAll,
                  icon: FiActivity,
                  tone: "bg-indigo-50/90 text-indigo-700",
                },
                {
                  label: "MCQ Avg",
                  value: totalAttemptedMcqs > 0 ? `${avgMcqMastery}%` : "—",
                  icon: FiZap,
                  tone: "bg-blue-50/90 text-blue-700",
                },
                {
                  label: "Cards",
                  value: flashcardStats?.totalCardsReviewed || 0,
                  icon: FiLayers,
                  tone: "bg-emerald-50/90 text-emerald-700",
                },
                {
                  label: "Voice Avg",
                  value: vivaStats?.totalSessions > 0 ? `${vivaStats.avgScore}%` : "—",
                  icon: FiMic,
                  tone: "bg-amber-50/90 text-amber-800",
                },
              ].map((stat) => {
                const StatIcon = stat.icon;
                return (
                  <div
                    key={stat.label}
                    className="flex items-center justify-between gap-2 rounded-sheet border border-white/60 bg-white/70 px-3.5 py-2.5 shadow-e1 backdrop-blur-xl backdrop-saturate-150"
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
          </div>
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
                          <span className="rounded-full border border-white/60 bg-white/80 px-2.5 py-0.5 text-[11px] font-bold text-brand tabular-nums">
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

        {/* ── Subject-by-Subject Average Progress (EasyUI BarChart) ──────── */}
        {unifiedHistory.length > 0 ? (
          <section className="db-section" aria-labelledby="ps-recent-heading">
            <div className="db-head items-center flex-wrap gap-3">
              <div>
                <h2 id="ps-recent-heading" className="db-h2">Subject <Accent>Progress</Accent></h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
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
                      onClick={() => {
                        setHistoryFilter(tab.id);
                        setChartPage(0);
                      }}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap transition-colors ${
                        historyFilter === tab.id
                          ? "bg-brand text-brand-fg border-brand"
                          : "border-white/60 bg-white/75 text-ink-muted backdrop-blur-md hover:bg-white hover:text-ink"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                {historyFilter === "all" ? (
                  <SegmentedControl
                    value={chartVariant}
                    onChange={setChartVariant}
                    label="Chart layout"
                    options={[
                      { value: "grouped", label: "Grouped" },
                      { value: "stacked", label: "Stacked" },
                    ]}
                  />
                ) : null}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Older test history"
                    onClick={() => setChartPage((p) => Math.min(totalChartPages - 1, p + 1))}
                    disabled={safeChartPage >= totalChartPages - 1}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/60 bg-white/75 text-ink backdrop-blur-md transition-colors hover:bg-white disabled:opacity-40"
                  >
                    <FiChevronLeft size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="More recent tests"
                    onClick={() => setChartPage((p) => Math.max(0, p - 1))}
                    disabled={safeChartPage === 0}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/60 bg-white/75 text-ink backdrop-blur-md transition-colors hover:bg-white disabled:opacity-40"
                  >
                    <FiChevronRight size={15} aria-hidden="true" />
                  </button>
                  {safeChartPage > 0 ? (
                    <button
                      type="button"
                      onClick={() => setChartPage(0)}
                      className="rounded-full bg-brand-soft px-3 py-1.5 text-[11px] font-bold text-brand hover:bg-brand hover:text-brand-fg transition-colors"
                    >
                      Current
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="mt-3 rounded-sheet border border-white/60 bg-white/70 p-4 sm:p-6 shadow-e2 backdrop-blur-xl backdrop-saturate-150">
              {chartWindow.length === 0 ? (
                <div className="py-10 text-center text-xs font-medium text-ink-muted">
                  No sessions recorded in this mode yet.
                </div>
              ) : (
                <BarChart
                  data={chartWindow}
                  series={activeSeries}
                  variant={historyFilter === "all" ? chartVariant : "grouped"}
                  height={240}
                  showLegend={historyFilter === "all"}
                  formatValue={(v) => `${Math.round(v)}%`}
                  formatTick={(v) => `${Math.round(v)}%`}
                  ariaLabel="Recent practice sessions score chart"
                />
              )}
            </div>
          </section>
        ) : null}
      </div>
    </>
  );
}
