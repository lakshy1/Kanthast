// pages/VivaPractice.jsx — Conversational 60/40 Voice Viva Studio with Elena (AI Examiner)
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { motion as Motion, AnimatePresence } from "framer-motion";
import { Helmet } from "react-helmet-async";
import {
  FiMic, FiMicOff, FiVolume2, FiVolumeX, FiSend, FiCheckCircle,
  FiAlertCircle, FiArrowLeft, FiBookOpen, FiClock, FiInfo, FiX,
  FiList, FiRotateCw, FiStar, FiMessageSquare, FiSquare,
  FiCheck, FiChevronDown, FiShield, FiSmile, FiArrowRight, FiPlay
} from "react-icons/fi";
import { Eyebrow, Accent } from "../components/ui/Brandmarks";
import {
  fetchVivaSubjects,
  fetchVivaChapters,
  startVivaSession,
  completeVivaSession,
  getVivaResult,
  getVivaHistory,
} from "../utils/practiceApi";
import { getSchoolClassLabel, getSelectedSchoolClass } from "../utils/schoolCatalogData";
import "../styles/practice-studio.css";
import { Choice, PracticeSetup, Results, SessionBar } from "../components/practice/PracticeKit";
import useViva from "../utils/useViva";
import VoiceRoom, { VoiceBarButtons } from "../components/practice/VoiceRoom";
import useTranscript from "../utils/useTranscript";

const hasAuth = () =>
  Boolean(localStorage.getItem("kanthastSchoolToken") && localStorage.getItem("kanthastSchoolUser"));

const getStudentName = () => {
  try {
    const u = JSON.parse(localStorage.getItem("kanthastSchoolUser") || "null");
    const raw = u?.firstName || u?.name || u?.fullName || "Student";
    return String(raw).trim().split(/\s+/)[0] || "Student";
  } catch {
    return "Student";
  }
};

// ── Star Rating Helper ────────────────────────────────────────────────────────
function StarRating({ rating = 0, size = 14 }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <FiStar
          key={n}
          size={size}
          className={n <= rating ? "text-amber-400 fill-amber-400" : "text-line-strong"}
        />
      ))}
    </span>
  );
}

// ── Viva Review & Transcript Modal ────────────────────────────────────────────
function VivaReviewModal({ isOpen, onClose, items, conversationLog = [], initialTab = "all", subject, rating, ratingLabel }) {
  const [filterTab, setFilterTab] = useState(initialTab);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const needsPolish = items.filter((it) => !it.evaluation || it.evaluation.score < 70);
  const strong = items.filter((it) => it.evaluation && it.evaluation.score >= 70);
  const displayed =
    filterTab === "needs_polish" ? needsPolish :
    filterTab === "strong" ? strong :
    items;

  return (
    <div className="review-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="viva-review-title">
      <div className="review-modal-content" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-start justify-between px-6 pt-6 pb-4 border-b border-line bg-surface">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <span className="w-8 h-8 rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                <FiMic size={18} />
              </span>
              <h2 id="viva-review-title" className="text-xl font-bold font-display text-ink">Session Review &amp; Transcript</h2>
              {rating > 0 && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/25 text-xs font-bold text-ink">
                  <StarRating rating={rating} size={12} />
                  {ratingLabel}
                </span>
              )}
            </div>
            <p className="text-xs text-ink-muted">
              {subject ? `${subject} • ` : ""}Inspect Elena's conversation transcript, rubric checkpoints, and 30-second model answers.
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
            onClick={() => setFilterTab("needs_polish")}
            className={`px-3.5 py-1.5 max-md:min-h-touch rounded-full text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ${
              filterTab === "needs_polish"
                ? "bg-critical text-white shadow-sm"
                : "bg-surface text-ink-muted border border-line hover:border-line-strong"
            }`}
          >
            <FiAlertCircle size={13} />
            Needs Polish ({needsPolish.length})
          </button>
          <button
            onClick={() => setFilterTab("strong")}
            className={`px-3.5 py-1.5 max-md:min-h-touch rounded-full text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ${
              filterTab === "strong"
                ? "bg-positive text-white shadow-sm"
                : "bg-surface text-ink-muted border border-line hover:border-line-strong"
            }`}
          >
            <FiCheckCircle size={13} />
            Strong ({strong.length})
          </button>
          <button
            onClick={() => setFilterTab("all")}
            className={`px-3.5 py-1.5 max-md:min-h-touch rounded-full text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ${
              filterTab === "all"
                ? "bg-brand text-brand-fg shadow-sm"
                : "bg-surface text-ink-muted border border-line hover:border-line-strong"
            }`}
          >
            <FiList size={13} />
            All Questions ({items.length})
          </button>
          {conversationLog.length > 0 && (
            <button
              onClick={() => setFilterTab("transcript")}
              className={`px-3.5 py-1.5 max-md:min-h-touch rounded-full text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ${
                filterTab === "transcript"
                  ? "bg-violet-600 text-white shadow-sm"
                  : "bg-surface text-ink-muted border border-line hover:border-line-strong"
              }`}
            >
              <FiMessageSquare size={13} />
              Voice Transcript ({conversationLog.length})
            </button>
          )}
        </div>

        {/* Body */}
        <div className="review-modal-scroll flex-1 overflow-y-auto p-6 space-y-4">
          {filterTab === "transcript" ? (
            <div className="space-y-3">
              {conversationLog.map((msg, i) => {
                const isElena = msg.speaker === "elena";
                return (
                  <div key={i} className={`flex ${isElena ? "justify-start" : "justify-end"}`}>
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        isElena
                          ? "bg-violet-500/10 border border-violet-500/20 text-ink rounded-tl-sm"
                          : "bg-brand text-brand-fg rounded-tr-sm"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 mb-1">
                        <span className="text-micro font-extrabold uppercase tracking-wider opacity-80">
                          {isElena ? "Elena (Examiner)" : "You"}
                        </span>
                        {typeof msg.score === "number" && (
                          <span className="text-micro font-extrabold px-2 py-0.5 rounded-full bg-black/15">
                            {msg.score}%
                          </span>
                        )}
                      </div>
                      <p>{msg.text}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : displayed.length === 0 ? (
            <div className="text-center py-12 text-ink-muted text-sm">
              No questions in this category.
            </div>
          ) : (
            displayed.map((item, idx) => {
              const ev = item.evaluation;
              const score = ev?.score ?? 0;
              const isStrong = score >= 70;
              return (
                <div
                  key={item.questionIndex ?? idx}
                  className="rounded-2xl border border-line bg-surface p-5 shadow-sm space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-ink-subtle">
                      Q{(item.questionIndex ?? idx) + 1} • {item.chapterTitle}
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-full text-micro font-extrabold uppercase tracking-wider flex items-center gap-1 ${
                        isStrong
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                          : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                      }`}
                    >
                      {isStrong ? <FiCheckCircle size={11} /> : <FiAlertCircle size={11} />}
                      Score: {score}%
                    </span>
                  </div>

                  <h3 className="text-base font-bold font-display text-ink leading-snug">
                    {item.question}
                  </h3>

                  {ev && (
                    <div className="p-3.5 rounded-xl bg-surface-sunken border border-line text-sm space-y-1.5">
                      <p className="text-micro font-bold uppercase tracking-wider text-ink-subtle">
                        Your Spoken Answer
                      </p>
                      <p className="text-ink italic">"{ev.transcript}"</p>
                      <p className="text-xs text-ink-muted pt-1 border-t border-line/60">
                        <strong className="text-ink">Elena's Feedback:</strong> {ev.feedback}
                      </p>
                    </div>
                  )}

                  {ev && (ev.matchedPoints?.length > 0 || ev.missedPoints?.length > 0) && (
                    <div className="grid sm:grid-cols-2 gap-2 text-xs">
                      {ev.matchedPoints?.map((pt, i) => (
                        <div key={`m-${i}`} className="flex items-start gap-1.5 p-2 rounded-lg bg-emerald-500/10 text-emerald-800 dark:text-emerald-300">
                          <FiCheckCircle size={13} className="mt-0.5 flex-shrink-0" />
                          <span>{pt}</span>
                        </div>
                      ))}
                      {ev.missedPoints?.map((pt, i) => (
                        <div key={`x-${i}`} className="flex items-start gap-1.5 p-2 rounded-lg bg-rose-500/10 text-rose-800 dark:text-rose-300">
                          <FiAlertCircle size={13} className="mt-0.5 flex-shrink-0" />
                          <span>Missed: {pt}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="p-3.5 rounded-xl bg-brand-soft/40 border border-brand/20 text-sm text-ink leading-relaxed">
                    <p className="text-micro font-bold uppercase tracking-wider text-brand mb-1">
                      Model 30-Second Spoken Answer
                    </p>
                    <p>{item.modelAnswer}</p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-line bg-surface flex items-center justify-between">
          <span className="text-xs text-ink-muted">
            {filterTab === "transcript"
              ? `${conversationLog.length} conversational turns`
              : `Showing ${displayed.length} of ${items.length} questions`}
          </span>
          <button onClick={onClose} className="btn-3d btn-3d-secondary text-xs px-5 py-2">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main VivaPractice Component ───────────────────────────────────────────────
export default function VivaPractice() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const studentName = getStudentName();

  // Screens: "picker" | "viva" | "results"
  const [screen, setScreen] = useState("picker");

  // Setup config
  const selectedClass = getSelectedSchoolClass();
  const [subjects, setSubjects] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState("");
  const [chapters, setChapters] = useState([]);
  const [selectedChapterNo, setSelectedChapterNo] = useState("");
  const [mode, setMode] = useState("standard");
  const [questionCount, setQuestionCount] = useState(5);

  // Active session
  const [sessionId, setSessionId] = useState(null);
  const [questions, setQuestions] = useState([]);

  // Results, History & Modal
  const [resultsData, setResultsData] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalInitialTab, setModalInitialTab] = useState("all");
  const [modalItems, setModalItems] = useState([]);
  const [modalLog, setModalLog] = useState([]);
  const [modalSubject, setModalSubject] = useState("");
  const [modalRating, setModalRating] = useState(0);
  const [modalRatingLabel, setModalRatingLabel] = useState("");

  // Load catalog & history
  useEffect(() => {
    if (!hasAuth()) {
      navigate("/login?next=/practice/viva");
      return;
    }
    let mounted = true;
    async function loadInitial() {
      try {
        setLoading(true);
        const [subjRes, histRes] = await Promise.all([
          fetchVivaSubjects(selectedClass),
          getVivaHistory().catch(() => ({ sessions: [] })),
        ]);
        if (!mounted) return;
        if (subjRes.success && subjRes.subjects?.length > 0) {
          setSubjects(subjRes.subjects);
          setSelectedSubject(subjRes.subjects[0].subject);
        }
        if (histRes.success) {
          setHistory(histRes.sessions || []);
        }
      } catch (err) {
        if (mounted) setError(err.message);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadInitial();
    return () => { mounted = false; };
  }, [navigate, selectedClass]);

  // Open Viva Review modal automatically when navigated via ?review=<sessionId>
  useEffect(() => {
    const reviewId = searchParams.get("review");
    if (!reviewId || !hasAuth()) return;
    getVivaResult(reviewId)
      .then((res) => {
        if (res?.success) {
          setModalItems(res.items || []);
          setModalLog(res.conversationLog || []);
          setModalSubject(res.session?.subject || "");
          setModalRating(res.session?.rating || 0);
          setModalRatingLabel(res.session?.ratingLabel || "");
          setModalInitialTab(res.conversationLog?.length > 0 ? "transcript" : "all");
          setIsModalOpen(true);
        }
      })
      .catch(() => {})
      .finally(() => {
        setSearchParams({}, { replace: true });
      });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (!selectedSubject) return;
    fetchVivaChapters(selectedSubject, selectedClass)
      .then((res) => {
        if (res.success) {
          setChapters(res.chapters || []);
          setSelectedChapterNo("");
        }
      })
      .catch(() => {});
  }, [selectedSubject, selectedClass]);

  // ── The conversation ────────────────────────────────────────────────────────
  // Saves the transcript, then shows the marks if anything was answered.
  const finishSession = async ({ sessionId: id, log }) => {
    try {
      await completeVivaSession(id, { conversationLog: log, status: "completed" });
      const [result, past] = await Promise.all([getVivaResult(id), getVivaHistory()]);
      if (past?.success) setHistory(past.sessions || []);
      if (result?.success && result.items?.some((item) => item.evaluation)) {
        setResultsData(result);
        setScreen("results");
        return;
      }
    } catch (err) {
      setError(err.message);
    }
    setScreen("picker");
  };
  const viva = useViva({ studentName, onFinished: finishSession });

  const [showTranscript, toggleTranscript] = useTranscript(viva.noMic);

  const handleStartSession = async () => {
    // Sound and the microphone must be asked for from this tap, before anything is awaited.
    viva.prepare();
    try {
      setLoading(true);
      setError(null);
      const res = await startVivaSession({
        class: selectedClass,
        subject: selectedSubject,
        chapterNo: selectedChapterNo || undefined,
        mode,
        count: sessionCount,
      });
      if (!res.questions?.length || !res.voice) throw new Error(res.message || "No questions for this selection.");
      setSessionId(res.sessionId);
      setQuestions(res.questions);
      setScreen("viva");
      viva.begin({ sessionId: res.sessionId, script: res.voice, count: res.questions.length });
    } catch (err) {
      viva.stop();
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleEndSessionEarly = () => {
    const log = viva.log();
    viva.stop();
    if (log.length) finishSession({ sessionId, log });
    else setScreen("picker");
  };

  const handleOpenHistoryReview = async (pastSessionId) => {
    try {
      setLoading(true);
      const res = await getVivaResult(pastSessionId);
      if (res.success) {
        setModalItems(res.items || []);
        setModalLog(res.conversationLog || []);
        setModalSubject(res.session?.subject || "");
        setModalRating(res.session?.rating || 0);
        setModalRatingLabel(res.session?.ratingLabel || "");
        setModalInitialTab(res.conversationLog?.length > 0 ? "transcript" : "all");
        setIsModalOpen(true);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const currentQuestion = questions[viva.index];
  const subjectInfo = subjects.find((s) => s.subject === selectedSubject);
  const selectedChapter = chapters.find((c) => String(c.chapterNo) === String(selectedChapterNo));
  const chapterTitle = selectedChapter?.chapterTitle;
  const countOf = (x) => x?.questionCount ?? x?.promptCount ?? x?.count ?? 0;
  const prompts = (n) => `${n} ${n === 1 ? "prompt" : "prompts"}`;
  const questionsLabel = (n) => `${n} ${n === 1 ? "question" : "questions"}`;
  const available = selectedChapterNo ? countOf(selectedChapter) : countOf(subjectInfo);
  const lengthOptions = available > 0
    ? [3, 5, 8].filter((n) => n <= available).concat(available < 8 && ![3, 5].includes(available) ? [available] : [])
    : [3, 5, 8];
  const sessionCount = lengthOptions.includes(questionCount) ? questionCount : lengthOptions.includes(5) ? 5 : lengthOptions[lengthOptions.length - 1];

  const openResults = (tab) => {
    setModalItems(resultsData.items || []);
    setModalLog(resultsData.conversationLog || []);
    setModalSubject(resultsData.session.subject);
    setModalRating(resultsData.session.rating || 0);
    setModalRatingLabel(resultsData.session.ratingLabel || "");
    setModalInitialTab(tab);
    setIsModalOpen(true);
  };

  return (
    <>
      <Helmet>
        <title>Voice Practice | Kanthast School</title>
        <meta name="description" content="Conversational Voice Practice with Elena, live transcription, and instant feedback." />
        <meta name="robots" content="noindex, follow" />
      </Helmet>

      {screen === "picker" && (
        <PracticeSetup
          title="Speak with"
          accent="Elena."
          subtitle="Answer board-style questions out loud, or type. Elena checks each one and keeps the transcript."
          subjects={subjects.map((s) => ({ name: s.subject, hint: prompts(countOf(s)) }))}
          subject={selectedSubject}
          onSubject={setSelectedSubject}
          loadingSubjects={loading && !subjects.length}
          chapters={chapters.map((c) => ({ ...c, hint: prompts(countOf(c)) }))}
          chapter={selectedChapterNo}
          onChapter={setSelectedChapterNo}
          allHint={prompts(countOf(subjectInfo))}
          summary={`${chapterTitle || "All chapters"} · ${mode === "strict" ? "Strict board" : "Supportive coach"} · ${questionsLabel(sessionCount)}`}
          noContentText={`Voice questions for ${getSchoolClassLabel(selectedClass)} are being added. MCQ practice and board questions are ready for this class.`}
          startLabel="Start talking"
          startIcon={FiMic}
          onStart={handleStartSession}
          starting={loading && subjects.length > 0}
          error={error}
          history={{
            title: "Past sessions",
            loading: loading && !history.length,
            empty: "Your voice sessions, scores and transcripts appear here.",
            onOpen: handleOpenHistoryReview,
            items: history.slice(0, 20).map((h) => ({
              id: h._id,
              subject: h.subject,
              score: h.overallScore ?? 0,
              date: h.completedAt,
              detail: [h.chapterTitle || (h.chapterNo ? `Ch ${h.chapterNo}` : "All chapters"), h.totalQuestions ? `${h.strongCount ?? 0}/${h.totalQuestions} strong` : null].filter(Boolean).join(" · "),
            })),
          }}
        >
          <Choice
            label="Elena’s style"
            value={mode}
            onChange={setMode}
            options={[
              { value: "standard", label: "Supportive coach", hint: "Gentle nudges on missed terms", icon: FiSmile },
              { value: "strict", label: "Strict board", hint: "Examiner-level phrasing", icon: FiShield },
            ]}
          />
          <Choice label="Session length" value={sessionCount} onChange={setQuestionCount} options={lengthOptions.map((n) => ({ value: n, label: questionsLabel(n), hint: { 3: "~2 min", 5: "~4 min", 8: "~6 min" }[n] ?? `~${Math.max(1, Math.round(n * 0.75))} min` }))} />
        </PracticeSetup>
      )}

      {screen === "viva" && (
        <div className="kp-session is-voice">
          <SessionBar
            subject={currentQuestion?.subject || selectedSubject}
            detail={currentQuestion ? `Ch ${currentQuestion.chapterNo}: ${currentQuestion.chapterTitle}` : ""}
            index={viva.index}
            total={questions.length}
            marks={questions.map((_, n) => (n < viva.index ? "done" : ""))}
            onQuit={handleEndSessionEarly}
            quitText="What you have answered is saved with its transcript."
          >
            <VoiceBarButtons viva={viva} transcript={showTranscript} onTranscript={toggleTranscript} />
          </SessionBar>
          {(error || viva.micProblem) && <p className="kp-error" role="alert">{error || viva.micProblem}</p>}

          <div className="kp-stage">
            <VoiceRoom viva={viva} studentName={studentName} transcript={showTranscript}>
              {currentQuestion && <h1>{currentQuestion.question}</h1>}
            </VoiceRoom>
          </div>
        </div>
      )}

      {screen === "results" && resultsData && (
        <Results
          score={resultsData.session.overallScore || 0}
          scoreLabel="Voice score"
          badge={<span className="kp-stars"><StarRating rating={resultsData.session.rating || 0} size={15} /> {resultsData.session.ratingLabel || "Completed"}</span>}
          headline="Session complete"
          line={`${resultsData.session.subject}: open any card to see what you said and how it was marked.`}
          stats={[
            { label: "Strong answers", value: resultsData.session.strongCount ?? 0, tone: "good", onClick: () => openResults("strong") },
            { label: "Needs polish", value: resultsData.session.needsWorkCount ?? 0, tone: "low", onClick: () => openResults("needs_polish") },
            { label: "Questions", value: resultsData.session.totalQuestions, onClick: () => openResults("all") },
          ]}
          actions={(
            <>
              <button type="button" className="kb-btn is-primary" onClick={() => setScreen("picker")}><FiRotateCw aria-hidden="true" /> New session</button>
              <Link to="/practice" className="kb-btn"><FiArrowLeft aria-hidden="true" /> Studio</Link>
            </>
          )}
        />
      )}

      <VivaReviewModal
        key={isModalOpen ? modalInitialTab : "closed"}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        items={modalItems}
        conversationLog={modalLog}
        initialTab={modalInitialTab}
        subject={modalSubject}
        rating={modalRating}
        ratingLabel={modalRatingLabel}
      />
    </>
  );
}
