// pages/PracticeStudio.jsx
// Practice Studio hub: shared page header, three mode cards and the recent sessions panel.
import { createElement, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchPracticeStudioData } from "../utils/queryClient";
import { Helmet } from "react-helmet-async";
import { FiZap, FiLayers, FiMic, FiArrowRight, FiActivity, FiX, FiPlay, FiFileText } from "react-icons/fi";
import PageHeader from "../components/app/PageHeader";
import "../styles/practice-studio.css";

const hasAuth = () =>
  Boolean(localStorage.getItem("kanthastSchoolToken") && localStorage.getItem("kanthastSchoolUser"));

const MODULE_META = {
  mcq: {
    label: "MCQ Practice",
    icon: FiZap,
    tone: "blue",
    to: "/practice/mcq",
  },
  flashcards: {
    label: "Flashcards",
    icon: FiLayers,
    tone: "green",
    to: "/practice/flashcards",
  },
  viva: {
    label: "Voice Practice",
    icon: FiMic,
    tone: "amber",
    to: "/practice/voice",
  },
  questions: {
    label: "Board Questions",
    icon: FiFileText,
    tone: "violet",
    to: "/practice/questions",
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
      {
        key: "questions",
        label: MODULE_META.questions.label,
        meta: MODULE_META.questions,
        tagline: "Real CBSE board questions for every chapter, by marks.",
        badge: null,
        latestLine: "Most asked first",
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

      <div className="dash prac">
        <PageHeader title="Ready to" accent="Practice?" subtitle="Quick drills, recall cards and voice practice.">
          {flashcardStats?.dueCount > 0 ? (
            <Link to="/practice/flashcards" className="kb-btn is-primary">
              {flashcardStats.dueCount} {flashcardStats.dueCount > 1 ? "flashcards" : "flashcard"} due <FiArrowRight aria-hidden="true" />
            </Link>
          ) : null}
          {/* Totals as small chips; hover or focus explains each one. */}
          <ul className="prac-stats" aria-label="Your practice totals">
            {[
              { tone: "violet", icon: FiActivity, value: totalSessionsAll, title: "Sessions", hint: "Practice sessions you have finished." },
              { tone: "blue", icon: FiZap, value: totalAttemptedMcqs > 0 ? `${avgMcqMastery}%` : "—", title: "MCQ average", hint: totalAttemptedMcqs > 0 ? `Across ${totalAttemptedMcqs} questions.` : "Answer a few questions to see it." },
              { tone: "green", icon: FiLayers, value: flashcardStats?.totalCardsReviewed || 0, title: "Cards reviewed", hint: "Flashcards you have rated." },
              { tone: "amber", icon: FiMic, value: vivaStats?.totalSessions > 0 ? `${vivaStats.avgScore}%` : "—", title: "Voice average", hint: vivaStats?.totalSessions > 0 ? "Across your voice sessions." : "Finish a voice session to see it." },
            ].map(({ tone, icon: Icon, value, title, hint }) => (
              <li key={title} className={`is-${tone}`}>
                <button type="button" aria-label={`${title}: ${value}`} onKeyDown={(e) => { if (e.key === "Escape") e.currentTarget.blur(); }}>
                  {createElement(Icon, { "aria-hidden": true })}
                  <b>{value}</b>
                </button>
                <span role="tooltip">
                  <strong>{title}</strong>
                  {hint}
                </span>
              </li>
            ))}
          </ul>
        </PageHeader>

        <ul className="prac-modes" aria-label="Choose your session">
          {modeCards.map((card) => {
            const Icon = card.meta.icon;
            return (
              <li key={card.key}>
                <Link to={card.meta.to} className={`dash-subject is-${card.meta.tone}`}>
                  <span className="dash-subject-icon" aria-hidden="true"><Icon /></span>
                  {card.badge ? <span className="dash-subject-tag">{card.badge}</span> : null}
                  <span className="dash-subject-art is-icon" aria-hidden="true"><Icon /></span>
                  <strong>{card.label}</strong>
                  <span>{card.tagline}</span>
                  <span className="dash-subject-status">{card.latestLine}</span>
                  <span className="kb-round" aria-hidden="true"><FiArrowRight /></span>
                </Link>
              </li>
            );
          })}
        </ul>

        <section className="kb-card prac-recent" aria-labelledby="ps-recent-heading">
          <header>
            <h2 id="ps-recent-heading">Recent Sessions</h2>
            {unifiedHistory.length > 0 ? (
              <div role="group" aria-label="Filter recent sessions" data-liquid="" data-panel=".prac-recent > :is(ul, p)">
                {[
                  { id: "all", label: `All (${unifiedHistory.length})` },
                  { id: "mcq", label: `MCQ (${mcqHistory.length})` },
                  { id: "flashcards", label: `Cards (${unifiedHistory.filter((i) => i.module === "flashcards").length})` },
                  { id: "viva", label: `Voice (${vivaHistory.length})` },
                ].map((tab) => (
                  <button key={tab.id} type="button" aria-pressed={historyFilter === tab.id} onClick={() => setHistoryFilter(tab.id)}>
                    {tab.label}
                  </button>
                ))}
              </div>
            ) : null}
          </header>
          {filteredHistory.length > 0 ? (
            <ul>
              {filteredHistory.slice(0, 12).map((item) => {
                const meta = MODULE_META[item.module];
                return (
                  <li key={item.key}>
                    <button type="button" onClick={() => setSelectedSession(item)} className={`is-${meta.tone}`}>
                      <i aria-hidden="true">{createElement(meta.icon)}</i>
                      <span>
                        <strong>{item.title}</strong>
                        <small>{meta.label} · {formatRelative(item.date) || "Recent"}</small>
                      </span>
                      <b className={item.score >= 70 ? "is-good" : ""}>{item.score}%</b>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p>{unifiedHistory.length ? "No sessions of this kind yet." : "Finish a session and your score appears here."}</p>
          )}
        </section>
      </div>

      {/* Tap-to-view Session Detail Modal */}
      {selectedSession ? (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-scrim/50 p-0 sm:p-4 backdrop-blur-sm"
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
