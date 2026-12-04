// pages/FlashcardPractice.jsx
// Flashcard Practice Engine — 3D tactile flip physics, SM-2 Spaced Repetition,
// bilateral flank navigation arrows, audio feedback, interactive results gauge & modal.
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion as Motion, AnimatePresence } from "framer-motion";
import { Helmet } from "react-helmet-async";
import {
  FiArrowLeft, FiArrowRight, FiRotateCw, FiCheck, FiX, FiLayers,
  FiBookOpen, FiAward, FiClock, FiCheckCircle, FiAlertCircle,
  FiChevronLeft, FiChevronRight, FiList, FiRefreshCw, FiZap,
  FiInfo, FiStar, FiChevronDown, FiTarget
} from "react-icons/fi";
import { Eyebrow, Accent } from "../components/ui/Brandmarks";
import {
  fetchFlashcardSubjects,
  fetchFlashcardChapters,
  startFlashcardSession,
  rateFlashcard,
  getFlashcardResult,
  getFlashcardHistory,
  getFlashcardStats
} from "../utils/practiceApi";
import { getSchoolClassLabel, getSelectedSchoolClass } from "../utils/schoolCatalogData";
import "../styles/practice-studio.css";
import { Choice, PracticeSetup, Results, SessionBar } from "../components/practice/PracticeKit";

const hasAuth = () =>
  Boolean(localStorage.getItem("kanthastSchoolToken") && localStorage.getItem("kanthastSchoolUser"));

const SUBJECT_THEMES = {
  Science: {
    color: "#059669",
    softBg: "rgba(5, 150, 105, 0.08)",
    badgeBorder: "rgba(5, 150, 105, 0.25)",
    text: "#059669",
  },
  Mathematics: {
    color: "#2563eb",
    softBg: "rgba(37, 99, 235, 0.08)",
    badgeBorder: "rgba(37, 99, 235, 0.25)",
    text: "#2563eb",
  },
  "Social Science": {
    color: "#d97706",
    softBg: "rgba(217, 119, 6, 0.08)",
    badgeBorder: "rgba(217, 119, 6, 0.25)",
    text: "#d97706",
  },
};

const getSubjectTheme = (subj) =>
  SUBJECT_THEMES[subj] || {
    color: "#1d4ed8",
    softBg: "rgba(29, 78, 216, 0.08)",
    badgeBorder: "rgba(29, 78, 216, 0.25)",
    text: "#1d4ed8",
  };

const RATING_INFO = {
  1: { label: "Again", days: "< 1 day", desc: "Repeat today", color: "#ef4444", bg: "#fef2f2" },
  2: { label: "Hard", days: "+1 day", desc: "Recalled with difficulty", color: "#f59e0b", bg: "#fffbeb" },
  3: { label: "Good", days: "+3 days", desc: "Solid recall", color: "#3b82f6", bg: "#eff6ff" },
  4: { label: "Easy", days: "+7 days", desc: "Instant mastery", color: "#10b981", bg: "#ecfdf5" },
};

// Subtle Web Audio sound effects
function playCardSound(type) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === "flip") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(320, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(560, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.04, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
      osc.start();
      osc.stop(ctx.currentTime + 0.08);
    } else if (type === "rate-mastered") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } else if (type === "rate-again") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(260, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(190, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.04, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.start();
      osc.stop(ctx.currentTime + 0.14);
    }
  } catch {
    // AudioContext blocked or unsupported, silently skip
  }
}

// ── 3D Card Animation Variants ────────────────────────────────────────────────
const cardSlideVariants = {
  enter: (dir) => ({
    x: dir > 0 ? 90 : -90,
    opacity: 0,
    scale: 0.96,
  }),
  center: {
    x: 0,
    opacity: 1,
    scale: 1,
    transition: { type: "spring", stiffness: 340, damping: 28 },
  },
  exit: (dir) => ({
    x: dir > 0 ? -90 : 90,
    opacity: 0,
    scale: 0.96,
    transition: { duration: 0.18, ease: "easeInOut" },
  }),
};

// ── Score Ring Gauge ──────────────────────────────────────────────────────────
// ── Flashcard Review Modal ────────────────────────────────────────────────────
function FlashcardReviewModal({ isOpen, onClose, cardsReviewed = [], initialTab = "all", subject = "" }) {
  const [filterTab, setFilterTab] = useState(initialTab);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const mistakes = cardsReviewed.filter((c) => c.rating <= 2);
  const mastered = cardsReviewed.filter((c) => c.rating >= 3);

  const displayedCards =
    filterTab === "mistakes" ? mistakes :
    filterTab === "mastered" ? mastered :
    cardsReviewed;

  return (
    <div className="review-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="review-modal-content"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between px-6 pt-6 pb-4 border-b border-line bg-surface">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="w-8 h-8 rounded-lg bg-brand-soft text-brand flex items-center justify-center">
                <FiLayers size={18} />
              </span>
              <h2 className="text-xl font-bold font-display text-ink">Deck Card Review</h2>
            </div>
            <p className="text-xs text-ink-muted">
              {subject ? `${subject} • ` : ""}Review memory cards, spaced repetition intervals and mnemonic tips.
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center border border-line text-ink-muted hover:text-ink hover:bg-surface-sunken transition-colors"
            aria-label="Close review modal"
          >
            <FiX size={18} />
          </button>
        </div>

        {/* Filter Tabs */}
        <div className="px-6 py-3 border-b border-line bg-surface-sunken flex items-center gap-2 overflow-x-auto">
          <button
            onClick={() => setFilterTab("mistakes")}
            className={`px-3.5 py-1.5 max-md:min-h-touch rounded-full text-xs font-bold transition-all flex items-center gap-1.5 ${
              filterTab === "mistakes"
                ? "bg-critical text-white shadow-sm"
                : "bg-surface text-ink-muted border border-line hover:border-line-strong"
            }`}
          >
            <FiAlertCircle size={13} />
            Needs Review ({mistakes.length})
          </button>
          <button
            onClick={() => setFilterTab("mastered")}
            className={`px-3.5 py-1.5 max-md:min-h-touch rounded-full text-xs font-bold transition-all flex items-center gap-1.5 ${
              filterTab === "mastered"
                ? "bg-positive text-white shadow-sm"
                : "bg-surface text-ink-muted border border-line hover:border-line-strong"
            }`}
          >
            <FiCheckCircle size={13} />
            Mastered ({mastered.length})
          </button>
          <button
            onClick={() => setFilterTab("all")}
            className={`px-3.5 py-1.5 max-md:min-h-touch rounded-full text-xs font-bold transition-all flex items-center gap-1.5 ${
              filterTab === "all"
                ? "bg-brand text-brand-fg shadow-sm"
                : "bg-surface text-ink-muted border border-line hover:border-line-strong"
            }`}
          >
            <FiList size={13} />
            All Cards ({cardsReviewed.length})
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="review-modal-scroll flex-1 overflow-y-auto p-6 space-y-4">
          {displayedCards.length === 0 ? (
            <div className="text-center py-12 text-ink-muted text-sm">
              No flashcards in this category.
            </div>
          ) : (
            displayedCards.map((item, idx) => {
              const card = item.card || {};
              const ratingMeta = RATING_INFO[item.rating] || RATING_INFO[3];
              const isNeedsReview = item.rating <= 2;

              return (
                <div
                  key={card.id || card._id || idx}
                  className="rounded-2xl border border-line bg-surface p-5 shadow-sm space-y-3.5 transition-shadow hover:shadow-md"
                >
                  {/* Top Bar */}
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-ink-subtle">
                      Card #{idx + 1} • {card.chapterTitle || "General"}
                    </span>
                    <span
                      className="px-2.5 py-1 rounded-full text-micro font-extrabold uppercase tracking-wider flex items-center gap-1"
                      style={{
                        backgroundColor: ratingMeta.bg,
                        color: ratingMeta.color,
                        border: `1px solid ${ratingMeta.color}40`,
                      }}
                    >
                      {isNeedsReview ? <FiAlertCircle size={11} /> : <FiCheckCircle size={11} />}
                      Rated: {ratingMeta.label} ({ratingMeta.days})
                    </span>
                  </div>

                  {/* Front: Prompt / Term */}
                  <div>
                    <p className="text-micro font-bold uppercase tracking-wider text-ink-subtle mb-1">
                      Term / Concept (Front)
                    </p>
                    <h3 className="text-base font-bold font-display text-ink leading-snug">
                      {card.front}
                    </h3>
                  </div>

                  {/* Back: Explanation / Definition */}
                  <div className="p-3.5 rounded-xl bg-surface-sunken border border-line text-sm text-ink leading-relaxed">
                    <p className="text-micro font-bold uppercase tracking-wider text-ink-subtle mb-1">
                      Explanation & Definition (Back)
                    </p>
                    <p>{card.back}</p>
                  </div>

                  {/* Mnemonic Pro-Tip */}
                  {card.mnemonic && (
                    <div className="flashcard-mnemonic-box text-xs">
                      <span className="font-bold text-amber-700 dark:text-amber-400 inline-flex items-center gap-1.5 mb-0.5">
                        <FiZap size={12} /> Memory Mnemonic
                      </span>
                      <p className="text-amber-900 dark:text-amber-200">{card.mnemonic}</p>
                    </div>
                  )}

                  {/* Formula */}
                  {card.formula && (
                    <div className="flashcard-formula-box text-xs text-ink font-mono">
                      <span className="font-bold text-ink-subtle block mb-0.5 text-micro uppercase tracking-wider">
                        Equation / Formula
                      </span>
                      <code>{card.formula}</code>
                    </div>
                  )}

                  {/* Key Exam Takeaway */}
                  {card.keyTakeaway && (
                    <p className="text-xs text-ink-muted flex items-start gap-1.5">
                      <FiTarget size={13} className="text-brand flex-shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-ink">Key Exam Takeaway: </strong>
                        {card.keyTakeaway}
                      </span>
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-line bg-surface flex items-center justify-between">
          <span className="text-xs text-ink-muted">
            Showing {displayedCards.length} of {cardsReviewed.length} cards
          </span>
          <button onClick={onClose} className="btn-3d btn-3d-secondary text-xs px-5 py-2">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ── MAIN FLASHCARD PRACTICE PAGE ──────────────────────────────────────────────
export default function FlashcardPractice() {
  const navigate = useNavigate();

  // Screen state: "picker" | "active" | "results"
  const [screen, setScreen] = useState("picker");

  // Catalog & options
  const [subjects, setSubjects] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedChapterNo, setSelectedChapterNo] = useState("");
  const selectedClass = getSelectedSchoolClass();
  const [mode, setMode] = useState("practice"); // "practice" | "spaced_review"
  const [cardLimit, setCardLimit] = useState(15);

  // Deck state
  const [sessionId, setSessionId] = useState(null);
  const [deck, setDeck] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [direction, setDirection] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const cardStartTimeRef = useRef(Date.now());
  const [ratings, setRatings] = useState([]);
  // A card rated "Again" goes to the back of the deck, at most twice, so it really does come back today.
  const requeuesRef = useRef({});
  const [openingId, setOpeningId] = useState(null);

  // Results & History
  const [resultsData, setResultsData] = useState(null);
  const [history, setHistory] = useState([]);
  const [dueCount, setDueCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Review Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalInitialTab, setModalInitialTab] = useState("all");

  // ── Load Catalog & History on Mount ─────────────────────────────────────────
  useEffect(() => {
    if (!hasAuth()) {
      navigate("/login?next=/practice/flashcards");
      return;
    }

    let isMounted = true;
    async function loadInitial() {
      try {
        setLoading(true);
        const [subjsRes, histRes, statsRes] = await Promise.all([
          fetchFlashcardSubjects(selectedClass),
          getFlashcardHistory(),
          getFlashcardStats().catch(() => ({ dueCount: 0 })),
        ]);

        if (!isMounted) return;

        if (subjsRes.success && subjsRes.subjects.length > 0) {
          setSubjects(subjsRes.subjects);
          setSelectedSubject(subjsRes.subjects[0].subject);
        }
        if (histRes.success) {
          setHistory(histRes.history || []);
        }
        if (statsRes.dueCount) {
          setDueCount(statsRes.dueCount);
        }
      } catch (err) {
        if (isMounted) setError(err.message);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadInitial();
    return () => {
      isMounted = false;
    };
  }, [selectedClass, navigate]);

  // ── Load Chapters when Subject Changes ──────────────────────────────────────
  useEffect(() => {
    if (!selectedSubject) return;
    let isMounted = true;
    async function loadChaps() {
      try {
        const res = await fetchFlashcardChapters(selectedSubject, selectedClass);
        if (isMounted && res.success) {
          setChapters(res.chapters || []);
          setSelectedChapterNo(""); // Default to all chapters
        }
      } catch {
        // Soft fail
      }
    }
    loadChaps();
    return () => {
      isMounted = false;
    };
  }, [selectedSubject, selectedClass]);

  // ── Start Study Session ─────────────────────────────────────────────────────
  const handleStartSession = async (reviewMode = mode) => {
    try {
      setLoading(true);
      setError(null);

      const res = await startFlashcardSession({
        schoolClass: selectedClass,
        subject: selectedSubject,
        chapterNo: selectedChapterNo !== "" ? selectedChapterNo : null,
        mode: reviewMode,
        limit: effectiveLimit,
      });

      if (!res.cards || res.cards.length === 0) {
        throw new Error("No flashcards found for this selection.");
      }

      setSessionId(res.sessionId);
      setDeck(res.cards);
      setCurrentIndex(0);
      setIsFlipped(false);
      setDirection(1);
      setRatings([]);
      requeuesRef.current = {};
      cardStartTimeRef.current = Date.now();
      setScreen("active");
    } catch (err) {
      setError(err.message || "Failed to start flashcard session.");
    } finally {
      setLoading(false);
    }
  };

  // ── Flip Card ───────────────────────────────────────────────────────────────
  const handleFlip = useCallback(() => {
    // If the user was selecting text, don't trigger flip on mouse up
    if (typeof window !== "undefined" && window.getSelection && window.getSelection()?.toString().trim().length > 0) {
      return;
    }
    playCardSound("flip");
    setIsFlipped((prev) => !prev);
  }, []);

  // ── Navigation (Previous / Next) ────────────────────────────────────────────
  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setDirection(-1);
      setCurrentIndex((prev) => prev - 1);
      setIsFlipped(false);
      cardStartTimeRef.current = Date.now();
    }
  }, [currentIndex]);

  const handleNext = useCallback(() => {
    if (currentIndex < deck.length - 1) {
      setDirection(1);
      setCurrentIndex((prev) => prev + 1);
      setIsFlipped(false);
      cardStartTimeRef.current = Date.now();
    }
  }, [currentIndex, deck.length]);

  // ── Rating Submission (SM-2) ────────────────────────────────────────────────
  const handleRateCard = useCallback(
    async (rating) => {
      if (!deck[currentIndex] || isSubmitting) return;

      const currentCard = deck[currentIndex];
      const responseMs = Date.now() - cardStartTimeRef.current;

      if (rating >= 3) playCardSound("rate-mastered");
      else playCardSound("rate-again");

      try {
        setIsSubmitting(true);
        await rateFlashcard(sessionId, {
          cardId: currentCard.id,
          rating,
          responseMs,
        });

        setRatings((prev) => { const copy = [...prev]; copy[currentIndex] = rating; return copy; });
        let deckLength = deck.length;
        if (rating === 1 && (requeuesRef.current[currentCard.id] || 0) < 2) {
          requeuesRef.current[currentCard.id] = (requeuesRef.current[currentCard.id] || 0) + 1;
          setDeck((prev) => [...prev, currentCard]);
          deckLength += 1;
        }
        const isLastCard = currentIndex >= deckLength - 1;

        if (isLastCard) {
          // Complete session and fetch final result
          const finalResult = await getFlashcardResult(sessionId);
          setResultsData(finalResult.session);
          setScreen("results");
          // Refresh past history
          getFlashcardHistory().then((h) => {
            if (h.success) setHistory(h.history);
          });
        } else {
          // Advance to next card
          setDirection(1);
          setCurrentIndex((prev) => prev + 1);
          setIsFlipped(false);
          cardStartTimeRef.current = Date.now();
        }
      } catch (err) {
        console.error("Error rating flashcard:", err);
      } finally {
        setIsSubmitting(false);
      }
    },
    [deck, currentIndex, isSubmitting, sessionId]
  );

  // ── Keyboard Shortcuts (Space, 1-4, Arrows) ─────────────────────────────────
  useEffect(() => {
    if (screen !== "active") return;

    const handleKeyDown = (e) => {
      // Don't capture inside inputs or while a dialog is open
      if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName) || document.querySelector('[role="dialog"]')) return;
      if ((e.code === "Space" || e.key === "Enter") && e.target.closest?.("button, a")) return;

      if (e.code === "Space") {
        e.preventDefault();
        handleFlip();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handlePrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleNext();
      } else if (["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        handleRateCard(Number(e.key));
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [screen, handleFlip, handlePrev, handleNext, handleRateCard]);

  // Current Card and Theme
  const currentCard = deck[currentIndex];
  const theme = currentCard ? getSubjectTheme(currentCard.subject) : getSubjectTheme(selectedSubject);

  const subjectInfo = subjects.find((s) => s.subject === selectedSubject);
  const chapterTitle = chapters.find((c) => String(c.chapterNo) === String(selectedChapterNo))?.chapterTitle;
  // Only offer deck sizes the chosen subject or chapter can fill; a small pool is offered whole.
  const pool = selectedChapterNo !== "" ? chapters.find((c) => String(c.chapterNo) === String(selectedChapterNo))?.cardCount : subjectInfo?.cardCount;
  const limitOptions = pool ? [...[10, 15, 20].filter((n) => n < pool), ...(pool <= 20 ? [pool] : [])] : [10, 15, 20];
  const effectiveLimit = pool ? Math.min(cardLimit, pool) : cardLimit;
  const hard = (resultsData?.againCount || 0) + (resultsData?.hardCount || 0);
  const openReview = (tab) => { setModalInitialTab(tab); setIsModalOpen(true); };

  const retryHardCards = () => {
    const cards = (resultsData.cardsReviewed || []).filter((cr) => cr.rating <= 2 && cr.card).map((cr) => cr.card);
    // a card rated twice comes back once
    const unique = [...new Map(cards.map((card) => [card.id, card])).values()];
    if (!unique.length) return;
    setDeck(unique);
    setRatings([]);
    requeuesRef.current = {};
    setCurrentIndex(0);
    setIsFlipped(false);
    setScreen("active");
  };

  // ── RENDER ──────────────────────────────────────────────────────────────────
  return (
    <>
      <Helmet>
        <title>Flashcards Studio | Kanthast School</title>
        <meta
          name="description"
          content="Master CBSE NCERT concepts, formulas and definitions with 3D tactile flashcards and SM-2 spaced repetition."
        />
      </Helmet>

      {screen === "picker" && (
        <PracticeSetup
          title="Lock in"
          accent="recall."
          subtitle="Flip, rate yourself, and the cards you find hard come back sooner."
          banner={dueCount > 0 && (
            <div className="kb-card kp-due">
              <i aria-hidden="true"><FiClock /></i>
              <p><b>{dueCount} card{dueCount > 1 ? "s" : ""} due for review today</b><small>Going over them now keeps them from fading.</small></p>
              <button type="button" className="kb-btn is-primary is-small" disabled={loading} onClick={() => { setMode("spaced_review"); handleStartSession("spaced_review"); }}>Review due cards</button>
            </div>
          )}
          subjects={subjects.map((s) => ({ name: s.subject, hint: `${s.cardCount} cards` }))}
          subject={selectedSubject}
          onSubject={setSelectedSubject}
          loadingSubjects={loading && !subjects.length}
          chapters={chapters.map((c) => ({ ...c, hint: `${c.cardCount} cards` }))}
          chapter={selectedChapterNo}
          onChapter={setSelectedChapterNo}
          allHint={`${subjectInfo?.cardCount ?? 0} cards`}
          summary={`${chapterTitle || "All chapters"} · ${mode === "practice" ? "Standard" : "Spaced review"} · up to ${effectiveLimit} cards`}
          noContentText={`Flashcards for ${getSchoolClassLabel(selectedClass)} are being added. MCQ practice and board questions are ready for this class.`}
          startLabel="Start deck"
          startIcon={FiLayers}
          onStart={() => handleStartSession()}
          starting={loading && subjects.length > 0}
          error={error}
          history={{
            title: "Recent decks",
            loading: loading && !history.length,
            empty: "Finished decks appear here, with the cards you rated.",
            openingId,
            onOpen: async (id) => {
              setOpeningId(id);
              try {
                const res = await getFlashcardResult(id);
                if (res.success) { setResultsData(res.session); openReview("all"); }
              } catch (err) {
                setError(err.message);
              } finally {
                setOpeningId(null);
              }
            },
            items: history.slice(0, 20).map((h) => ({
              id: h._id,
              subject: h.subject,
              score: h.masteryScore ?? 0,
              date: h.completedAt || h.createdAt,
              detail: [h.chapterTitle || "All chapters", h.cardsTotal ? `${h.cardsTotal} cards` : null].filter(Boolean).join(" · "),
            })),
          }}
        >
          <div className="kp-options is-two">
            <Choice
              label="Review mode"
              value={mode}
              onChange={setMode}
              options={[
                { value: "practice", label: "Standard", hint: "Any cards", icon: FiLayers },
                { value: "spaced_review", label: "Spaced", hint: "Due cards first", icon: FiRefreshCw },
              ]}
            />
            <Choice label="Deck size" value={effectiveLimit} onChange={setCardLimit} options={limitOptions.map((n) => ({ value: n, label: `${n}`, hint: "cards" }))} />
          </div>
        </PracticeSetup>
      )}

      {screen === "active" && currentCard && (
        <div className="kp-session">
          <SessionBar
            subject={currentCard.subject}
            detail={currentCard.chapterTitle}
            index={currentIndex}
            total={deck.length}
            marks={deck.map((_, n) => (!ratings[n] ? "" : ratings[n] >= 3 ? "right" : "wrong"))}
            onQuit={() => setScreen("picker")}
            quitText="Cards you have already rated are saved."
          />

          <div className="kp-stage">
            <div className="flashcard-stage kp-flip">
              <AnimatePresence mode="wait" custom={direction}>
                <Motion.div key={currentIndex} custom={direction} variants={cardSlideVariants} initial="enter" animate="center" exit="exit" className="w-full h-full">
                      <div
                        onClick={handleFlip}
                        className={`flashcard-flipper cursor-pointer ${isFlipped ? "is-flipped" : ""}`}
                        role="button"
                        tabIndex={0}
                        aria-label={isFlipped ? "Flashcard answer face. Click to flip." : "Flashcard question face. Click to flip."}
                      >
                        {/* ── FRONT FACE (Question / Term / Formula) ──────── */}
                        <div className="flashcard-face flashcard-front p-5 sm:p-7 md:p-8 justify-between">
                          {/* Front Top meta */}
                          <div className="flex items-center justify-between">
                            <span
                              className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
                              style={{
                                backgroundColor: theme.softBg,
                                color: `color-mix(in srgb, ${theme.text}, white var(--lift, 0%))`,
                                border: `1px solid ${theme.badgeBorder}`,
                              }}
                            >
                              {currentCard.topicTitle || currentCard.chapterTitle}
                            </span>
                            <span className="text-xs font-bold text-ink-subtle uppercase tracking-wider">
                              Difficulty: {currentCard.difficulty === 1 ? "Easy" : currentCard.difficulty === 2 ? "Medium" : "Hard"}
                            </span>
                          </div>

                          {/* Front Main Stem */}
                          <div className="my-auto py-4 sm:py-6 text-center space-y-3 max-w-2xl mx-auto">
                            {currentCard.frontHint && (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-sunken border border-line text-xs font-semibold text-ink-subtle">
                                <FiInfo size={12} className="text-brand" /> Hint: {currentCard.frontHint}
                              </span>
                            )}
                            <h2 className="text-xl sm:text-2xl md:text-3xl lg:text-[2.25rem] font-extrabold font-display text-ink leading-snug">
                              {currentCard.front}
                            </h2>
                          </div>

                          {/* Front Bottom Action Bar */}
                          <div className="flex items-center justify-between pt-3 border-t border-line text-ink-muted">
                            <div className="flip-prompt-pill">
                              <FiRotateCw size={13} className="animate-spin-slow" />
                              <span>Tap the card to reveal</span>
                            </div>
                            <span className="text-xs font-semibold text-ink-subtle hidden sm:inline">
                              Keys 1 to 4 rate it
                            </span>
                          </div>
                        </div>

                        {/* ── BACK FACE (Answer / Derivation / Mnemonics) ─── */}
                        <div className="flashcard-face flashcard-back p-5 sm:p-7 md:p-8 justify-between">
                          {/* Back Top meta */}
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center gap-1.5">
                              <FiCheck size={13} /> Answer & High-Yield Analysis
                            </span>
                            <span className="text-xs font-bold text-ink-subtle uppercase tracking-wider hidden sm:inline">
                              Click or Space to Flip Back
                            </span>
                          </div>

                          {/* Back Main Content with Smooth Mouse Wheel Scroll */}
                          <div
                            className="flashcard-scroll-body flex-1 min-h-0 my-auto py-2 sm:py-3 space-y-3 pr-2"
                          >
                            <p className="text-base sm:text-lg md:text-xl font-medium text-ink leading-relaxed">
                              {currentCard.back}
                            </p>

                            {/* Equation / Formula Highlight */}
                            {currentCard.formula && (
                              <div className="flashcard-formula-box text-xs sm:text-sm text-ink font-mono p-3 rounded-xl">
                                <span className="font-bold text-ink-subtle block mb-0.5 text-micro uppercase tracking-wider">
                                  Key Formula:
                                </span>
                                <code>{currentCard.formula}</code>
                              </div>
                            )}

                            {/* Mnemonic Pro-Tip */}
                            {currentCard.mnemonic && (
                              <div className="flashcard-mnemonic-box text-xs sm:text-sm p-3 sm:p-3.5 rounded-xl">
                                <span className="font-bold text-amber-700 dark:text-amber-400 inline-flex items-center gap-1.5 mb-0.5 text-xs uppercase tracking-wider">
                                  <FiZap size={12} /> Memory Mnemonic
                                </span>
                                <p className="text-amber-950 dark:text-amber-100 leading-snug">
                                  {currentCard.mnemonic}
                                </p>
                              </div>
                            )}

                            {/* Key Exam Takeaway */}
                            {currentCard.keyTakeaway && (
                              <p className="text-xs sm:text-sm text-ink-muted flex items-start gap-1.5">
                                <FiTarget size={14} className="text-brand flex-shrink-0 mt-0.5" />
                                <span>
                                  <strong className="text-ink">Key Exam Takeaway: </strong>
                                  {currentCard.keyTakeaway}
                                </span>
                              </p>
                            )}
                          </div>

                          {/* Back Bottom Bar */}
                          <div className="flex items-center justify-between pt-2.5 border-t border-line text-ink-muted flex-shrink-0">
                            <div className="flip-prompt-pill">
                              <FiRotateCw size={13} />
                              <span>Click or Space to flip</span>
                            </div>
                            <span className="text-xs font-bold text-ink-subtle">
                              How well did you know it?
                            </span>
                          </div>
                        </div>
                      </div>
                </Motion.div>
              </AnimatePresence>
            </div>
          </div>

          <footer className="kp-dock">
            <button type="button" className="kb-round kp-step" onClick={handlePrev} disabled={currentIndex === 0} aria-label="Previous card"><FiChevronLeft aria-hidden="true" /></button>
            {isFlipped ? (
              <div className="kp-rate" role="group" aria-label="How well did you remember it?">
                {Object.entries(RATING_INFO).map(([value, info]) => (
                  <button key={value} type="button" className={`is-${info.label.toLowerCase()}`} onClick={() => handleRateCard(Number(value))} disabled={isSubmitting} title={`${info.desc} · key ${value}`}>
                    <b>{info.label}</b>
                    <small>{info.days}</small>
                  </button>
                ))}
              </div>
            ) : (
              <button type="button" className="kb-btn is-primary kp-reveal" onClick={handleFlip}><FiRotateCw aria-hidden="true" /> Show answer <kbd>Space</kbd></button>
            )}
            <button type="button" className="kb-round kp-step" onClick={handleNext} disabled={currentIndex === deck.length - 1} aria-label="Next card"><FiChevronRight aria-hidden="true" /></button>
          </footer>
        </div>
      )}

      {screen === "results" && resultsData && (
        <Results
          score={resultsData.masteryScore || 0}
          scoreLabel="Mastery"
          headline={resultsData.masteryScore >= 80 ? "Outstanding recall!" : resultsData.masteryScore >= 50 ? "Good progress" : "Keep going"}
          line={hard ? "Cards marked Again or Hard come back soon, while a second look helps most." : "Every card felt solid. They will come back after a longer gap."}
          stats={[
            { label: "Mastered", value: (resultsData.goodCount || 0) + (resultsData.easyCount || 0), tone: "good", onClick: () => openReview("mastered") },
            { label: "To repeat", value: hard, tone: "low", onClick: () => openReview("mistakes") },
            { label: "Cards", value: resultsData.cardsTotal || resultsData.cardsReviewed?.length || 0, onClick: () => openReview("all") },
            { label: "Next review", value: resultsData.againCount > 0 ? "Today" : "3–7 days" },
          ]}
          actions={(
            <>
              {hard > 0 && <button type="button" className="kb-btn is-primary" onClick={retryHardCards}><FiRefreshCw aria-hidden="true" /> Go over hard cards ({hard})</button>}
              <button type="button" className={`kb-btn${hard ? "" : " is-primary"}`} onClick={() => setScreen("picker")}><FiLayers aria-hidden="true" /> Another deck</button>
              <Link to="/practice" className="kb-btn"><FiArrowLeft aria-hidden="true" /> Studio</Link>
            </>
          )}
        />
      )}

      {/* Interactive Modal for Reviewing Cards */}
      <FlashcardReviewModal
        key={isModalOpen ? modalInitialTab : "closed"}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        cardsReviewed={resultsData?.cardsReviewed || []}
        initialTab={modalInitialTab}
        subject={resultsData?.subject || selectedSubject}
      />
    </>
  );
}
