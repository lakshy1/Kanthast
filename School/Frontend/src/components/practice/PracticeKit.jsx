// The one layout all three practice modes share: set up, practise, see how it went.
import { getSchoolClassLabel, getSelectedSchoolClass } from "../../utils/schoolCatalogData";
import { createElement, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion as Motion } from "framer-motion";
import { FiArrowLeft, FiArrowRight, FiCheck, FiClock, FiX } from "react-icons/fi";
import PageHeader from "../app/PageHeader";
import Dropdown from "../app/Dropdown";
import Modal from "../ui/Modal";
import { lookFor } from "../../utils/subjectLooks";
import { haptic } from "../../native";
import "../../styles/practice-kit.css";

/** A new screen starts at its top, wherever the one before was scrolled to. */
function useStartAtTop() {
  useEffect(() => {
    window.scrollTo(0, 0);
    document.getElementById("main-content")?.scrollTo(0, 0);
  }, []);
}

const shortDate = (value) => (value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "");
const scoreTone = (score) => (score >= 70 ? "good" : score >= 40 ? "fair" : "low");

/** A row of choices with the liquid highlight. `options` are { value, label, hint?, icon? }. */
export function Choice({ label, options, value, onChange }) {
  return (
    <div className="kp-field">
      <p>{label}</p>
      <div className="kp-choice lq-track lq-soft" role="group" aria-label={label} data-liquid="" style={{ "--n": options.length }}>
        {options.map((option) => (
          <button key={option.value} type="button" aria-pressed={value === option.value} onClick={() => { haptic("light"); onChange(option.value); }}>
            {option.icon && createElement(option.icon, { "aria-hidden": true })}
            <span><b>{option.label}</b>{option.hint && <small>{option.hint}</small>}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function SubjectPicker({ subjects, value, onChange, loading, onReload, emptyText }) {
  if (loading) return <div className="kp-subjects" aria-busy="true">{[0, 1, 2, 3, 4, 5].map((n) => <span key={n} className="kp-ghost" />)}</div>;
  if (!subjects.length) {
    return (
      <div className="kp-empty">
        <p>{emptyText || "No subjects loaded yet."}</p>
        {!emptyText && onReload && <button type="button" className="kb-btn is-small" onClick={onReload}>Reload</button>}
      </div>
    );
  }
  return (
    <div className="kp-subjects" role="group" aria-label="Subject">
      {subjects.map((subject) => {
        const [, tone, icon] = lookFor(subject.name);
        const on = subject.name === value;
        return (
          <button key={subject.name} type="button" className={`kp-subject is-${tone}`} aria-pressed={on} onClick={() => { haptic("light"); onChange(subject.name); }}>
            <i aria-hidden="true">{createElement(icon)}</i>
            <span><b>{subject.name}</b><small>{subject.hint}</small></span>
            <em aria-hidden="true"><FiCheck /></em>
          </button>
        );
      })}
    </div>
  );
}

/** `items` are { id, subject, detail, score, date }; the summary above them is worked out here. */
function History({ title, items, onOpen, openingId, loading, empty }) {
  const scores = items.map((item) => item.score ?? 0);
  const average = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
  return (
    <aside className="kb-card kp-history" aria-label={title}>
      <h2><FiClock aria-hidden="true" /> {title}</h2>
      {items.length > 0 && (
        <dl>
          <div><dt>Sessions</dt><dd>{items.length}</dd></div>
          <div><dt>Average</dt><dd>{average}%</dd></div>
          <div><dt>Best</dt><dd>{Math.max(...scores)}%</dd></div>
        </dl>
      )}
      {loading ? (
        <ul aria-busy="true">{[0, 1, 2, 3].map((n) => <li key={n} className="kp-ghost" />)}</ul>
      ) : !items.length ? (
        <p className="kp-empty">{empty}</p>
      ) : (
        <ul>
          {items.map((item) => {
            const [, tone, icon] = lookFor(item.subject);
            return (
              <li key={item.id}>
                <button type="button" className={`is-${tone}`} onClick={() => onOpen(item.id)} disabled={openingId === item.id} aria-label={`Review ${item.subject}, ${item.score ?? 0}%, ${shortDate(item.date)}`}>
                  <i aria-hidden="true">{createElement(icon)}</i>
                  <span><b>{item.subject}</b><small>{[item.detail, shortDate(item.date)].filter(Boolean).join(" · ")}</small></span>
                  <strong className={`kp-score is-${scoreTone(item.score ?? 0)}`}>{item.score ?? 0}%</strong>
                  <FiArrowRight aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}

export function PracticeSetup({
  title, accent, subtitle, subjects, subject, onSubject, loadingSubjects, onReload,
  chapters, chapter, onChapter, allHint, children, summary, startLabel, startIcon, onStart, starting, error, banner, history, noContentText,
}) {
  return (
    <div className="dash kp">
      <PageHeader title={title} accent={accent} subtitle={subtitle}>
        <span className="kp-class">{getSchoolClassLabel(getSelectedSchoolClass()) || "Class"}</span>
        <Link to="/practice" className="kb-btn is-small"><FiArrowLeft aria-hidden="true" /> Practice Studio</Link>
      </PageHeader>
      {banner}
      <div className="kp-grid">
        <section className="kb-card kp-build" aria-label="Set up your session">
          <div className="kp-scroll">
            <div className="kp-field">
              <p>Subject</p>
              <SubjectPicker subjects={subjects} value={subject} onChange={onSubject} loading={loadingSubjects} onReload={onReload} emptyText={error ? "" : noContentText} />
            </div>
            {chapters.length > 0 && (
              <div className="kp-field kp-chapter">
                <p>Chapter</p>
                <Dropdown
                  label="Chapter"
                  value={String(chapter)}
                  onChange={onChapter}
                  options={[{ value: "", label: "All chapters", hint: allHint }, ...chapters.map((c) => ({ value: String(c.chapterNo), label: `Ch ${c.chapterNo}: ${c.chapterTitle}`, hint: c.hint }))]}
                />
              </div>
            )}
            {children}
          </div>
          {error && <p className="kp-error" role="alert">{error}</p>}
          <footer>
            <p aria-live="polite"><b>{subject || "Pick a subject"}</b><small>{summary}</small></p>
            <button type="button" className="kb-btn is-primary kp-go" onClick={onStart} disabled={!subject || starting}>
              {starting ? <span className="kp-spin" aria-hidden="true" /> : startIcon && createElement(startIcon, { "aria-hidden": true })}
              {starting ? "Getting ready…" : startLabel}
            </button>
          </footer>
        </section>
        <History {...history} />
      </div>
    </div>
  );
}

/** Top of a running session: what it is, how far along, and the way out. `marks[i]` is "right", "wrong", "done" or empty. */
export function SessionBar({ subject, detail, index, total, marks = [], counter, children, onQuit, quitText }) {
  const [asking, setAsking] = useState(false);
  useStartAtTop();
  const [, tone, icon] = lookFor(subject);
  return (
    <header className={`kp-bar is-${tone}`}>
      <i aria-hidden="true">{createElement(icon)}</i>
      <div className="kp-bar-title"><b>{subject}</b><small>{detail}</small></div>
      <div className="kp-bar-tools">
        {children}
        <span className="kp-count">{counter ?? `${index + 1} of ${total}`}</span>
        <button type="button" className="kb-btn is-small kp-quit" onClick={() => setAsking(true)}><FiX aria-hidden="true" /> <span>End</span></button>
      </div>
      {total > 0 && (
        <ol className="kp-steps" aria-label={`Progress: ${index + 1} of ${total}`}>
          {Array.from({ length: total }, (_, i) => <li key={i} data-mark={marks[i] || undefined} aria-current={i === index ? "step" : undefined} />)}
        </ol>
      )}
      <Modal
        open={asking}
        onClose={() => setAsking(false)}
        title="End this session?"
        description={quitText}
        footer={(
          <div className="flex justify-end gap-3">
            <button type="button" className="btn-secondary" onClick={() => setAsking(false)}>Keep going</button>
            <button type="button" className="btn-primary" onClick={() => { setAsking(false); onQuit(); }}>End session</button>
          </div>
        )}
      />
    </header>
  );
}

/** The end of a session. `stats` are { label, value, tone?, onClick? }. `side` fills the second column. */
export function Results({ score, scoreLabel, headline, line, badge, stats, actions, side }) {
  const [shown, setShown] = useState(0);
  const tone = scoreTone(score);
  useStartAtTop();
  // The number counts up with the ring.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.reduceMotion === "true") { setShown(score); return undefined; }
    const from = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min((now - from) / 900, 1);
      setShown(Math.round(score * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [score]);

  return (
    <div className={`dash kp kp-results${side ? "" : " is-solo"}`}>
      <section className={`kb-card kp-score-card is-${tone}`} aria-label="Your result">
        <div className="kp-ring" role="img" aria-label={`${score}% ${scoreLabel}`}>
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="52" />
            {score > 0 && <Motion.circle cx="60" cy="60" r="52" pathLength="100" initial={{ strokeDasharray: "0 100" }} animate={{ strokeDasharray: `${score} 100` }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />}
          </svg>
          <span aria-hidden="true"><b>{shown}%</b><small>{scoreLabel}</small></span>
        </div>
        {badge}
        <h1>{headline}</h1>
        <p>{line}</p>
        <ul className="kp-stats">
          {stats.map((stat) => {
            const body = <><b>{stat.value}</b><span>{stat.label}</span></>;
            return (
              <li key={stat.label} data-tone={stat.tone}>
                {stat.onClick ? <button type="button" onClick={stat.onClick} aria-label={`${stat.label}: ${stat.value}. Review`}>{body}<FiArrowRight aria-hidden="true" /></button> : <div>{body}</div>}
              </li>
            );
          })}
        </ul>
        <div className="kp-actions">{actions}</div>
      </section>
      {side}
    </div>
  );
}
