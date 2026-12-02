import { createElement, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { FaArrowRight, FaChevronRight, FaPlay } from "react-icons/fa6";
import SlideArrow from "../components/app/SlideArrow";
import useSlider from "../utils/useSlider";
import { Badges, JourneyCard } from "../components/app/Journey";
import DailyQuote from "../components/app/DailyQuote";
import { PAYMENTS_OPEN } from "../config/launch";
import useLiveVideos from "../utils/useLiveVideos";
import { getProfile } from "../utils/authApi";
import { useAppSettings } from "../utils/settings";
import { formatRemaining, getLastWatched } from "../utils/progress";
import { lookFor } from "../utils/subjectLooks";
import useStudyData from "../utils/useStudyData";
import useLessonProgress from "../utils/useLessonProgress";
import StreakMoment from "../components/app/StreakMoment";
import { isApp } from "../native";
import {
  buildSchoolSubjects, lessonHref, readWatched, resumeHref, summarize, toSeconds,
} from "../utils/learning";
import { getSelectedSchoolClass, hasPaidForSchoolClass } from "../utils/schoolCatalogData";

const asset = (path) => `${import.meta.env.BASE_URL}${path}`;
const thumb = (videoId) => asset(`lesson-thumbs/${videoId}.webp`);
const hideBroken = (event) => { event.currentTarget.style.visibility = "hidden"; };

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? "Up late" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

// Unwatched lessons, taken one subject at a time so the row is not all one subject.
function recommend(subjects, watched, limit = 10) {
  const queues = subjects.map((s) => s.videos.filter((l) => !watched[l.videoId]));
  const picks = [];
  for (let i = 0; picks.length < limit && queues.some((q) => i < q.length); i += 1) {
    for (const q of queues) if (q[i] && picks.length < limit) picks.push(q[i]);
  }
  return picks;
}

export default function Dashboard() {
  const settings = useAppSettings();
  const classValue = getSelectedSchoolClass();
  const token = localStorage.getItem("kanthastSchoolToken") || "";
  // Re-read the saved progress when this account's copy arrives from the server.
  const synced = useLessonProgress();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const resume = useMemo(() => getLastWatched(), [synced]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const watched = useMemo(() => readWatched(), [synced]);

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

  // Until payments open every signed in student sees the full dashboard, as there is nothing to pay for.
  const paid = hasPaidForSchoolClass() || !PAYMENTS_OPEN;
  const liveVersion = useLiveVideos();
  // Subjects with videos come first; the sort is stable, so catalog order holds otherwise.
  const subjects = useMemo(
    () => (paid ? buildSchoolSubjects(classValue).sort((a, b) => Boolean(b.videos.length) - Boolean(a.videos.length)) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [classValue, paid, liveVersion]
  );
  const summary = summarize(subjects, watched);
  const { streak, log, activity } = useStudyData();
  const { attach: subjectsTrack, go: slideSubjects, overflows: subjectsOverflow, atStart: subjectsAtStart, atEnd: subjectsAtEnd } = useSlider();
  const showPercent = settings.showProgressPercent;

  const nextVideo = summary.videos.find((l) => !watched[l.videoId]);
  const pick = resume || nextVideo || null;
  const pickHref = !paid ? "/subscription" : resume ? resumeHref(resume) : nextVideo ? lessonHref(nextVideo) : "/library";
  const pickPercent = resume?.percent || 0;
  const pickDuration = resume ? resume.durationLabel : nextVideo?.duration;
  const pickSubject = pick?.module || pick?.subject || "";
  const [, pickTone, pickIcon] = lookFor(pickSubject);

  return (
    <div className="dash">
      {/* Wait for the server: a placeholder 0 would look like a broken streak and reset the milestones. */}
      {activity ? <StreakMoment streak={streak} log={log} /> : null}
      <section className="dash-hero" aria-labelledby="dash-title">
        <img className="dash-cap" src={asset("app-art/cap.webp")} alt="" width="261" height="238" />
        <div className="dash-hello">
          <div className="dash-greet">
            <h1 id="dash-title">
              {greeting()}, <em>{firstName || "student"}.</em>
            </h1>
            <Badges summary={summary} streak={streak} log={log} />
          </div>
          <p>{summary.done ? "Keep going! You’re making great progress." : "Watch your first lesson to get going."} <span aria-hidden="true">🚀</span></p>
          <div className="dash-actions">
            <Link to={pickHref} className="kb-btn is-primary">
              <FaPlay aria-hidden="true" /> {summary.done || resume ? "Continue Learning" : "Start Learning"}
            </Link>
            {isApp ? null : <Link to="/subscription" className="kb-btn">View Plan <FaArrowRight aria-hidden="true" /></Link>}
          </div>
        </div>
        <JourneyCard summary={summary} streak={streak} log={log} showPercent={showPercent} />
      </section>

      {paid && pick ? (
        <Link to={pickHref} className={`kb-card dash-resume is-${pickTone}`}>
          {/* the lesson's own frame, blurred, colours the card behind it */}
          <img className="dash-resume-bg" src={thumb(pick.videoId)} alt="" aria-hidden="true" onError={hideBroken} />
          <span className="dash-resume-thumb">
            <img src={thumb(pick.videoId)} alt="" onError={hideBroken} />
            {pickSubject ? <em className="lesson-chip">{createElement(pickIcon, { "aria-hidden": true })}<span>{pickSubject}</span></em> : null}
            <i aria-hidden="true"><FaPlay /></i>
            {pickDuration ? <small>{pickDuration}</small> : null}
          </span>
          <span className="dash-resume-text">
            <small><FaPlay aria-hidden="true" /> {resume ? "Continue watching" : "Up next"}</small>
            <strong title={pick.title}>{pick.title || "Your last lesson"}</strong>
            <span>{pick.section || pick.chapter}</span>
          </span>
          {resume ? (
            <span className="dash-resume-progress">
              <progress max="100" value={pickPercent} aria-label="Lesson progress" />
              <span>
                {showPercent ? <b>{pickPercent}%</b> : null}
                {resume.remainingSeconds ? formatRemaining(resume.remainingSeconds) : null}
              </span>
            </span>
          ) : null}
          <span className="kb-round is-solid" aria-hidden="true"><FaChevronRight /></span>
        </Link>
      ) : null}

      <section aria-labelledby="dash-subjects">
        <div className="dash-head">
          <h2 id="dash-subjects" className="kb-section-title">Your Subjects.</h2>
          {paid ? (
            <div className="dash-head-tools">
              {subjectsOverflow ? (
                <>
                  <SlideArrow direction={-1} disabled={subjectsAtStart} onGo={slideSubjects} label="Previous subjects" />
                  <SlideArrow direction={1} disabled={subjectsAtEnd} onGo={slideSubjects} label="More subjects" />
                </>
              ) : null}
              <Link to="/library" className="kb-btn is-small" aria-label="View all subjects">View All <span className="dash-wide">Subjects</span> <FaArrowRight aria-hidden="true" /></Link>
            </div>
          ) : null}
        </div>
        {paid ? (
          <ul ref={subjectsTrack} className="dash-subjects is-slider">
            {subjects.map((s) => (
              <li key={s.subjectId}><SubjectCard subject={s} watched={watched} showPercent={showPercent} /></li>
            ))}
          </ul>
        ) : (
          <div className="kb-card kb-panel">
            <p>Pick Class VIII, IX or X to unlock its subjects, chapters and progress.</p>
            <Link to="/subscription" className="kb-btn is-primary">Choose a class</Link>
          </div>
        )}
      </section>

      <div className="dash-bottom">
        <Recommended lessons={recommend(subjects, watched)} />
        <DailyQuote />
      </div>
    </div>
  );
}

function SubjectCard({ subject, watched, showPercent }) {
  const ready = subject.videos.length;
  const done = subject.videos.filter((l) => watched[l.videoId]).length;
  const percent = ready ? Math.round((done / ready) * 100) : 0;
  const [, tone, icon, art] = lookFor(subject.name);

  return (
    <Link to={`/library?subject=${encodeURIComponent(subject.name)}`} className={`dash-subject is-${tone}`}>
      <span className="dash-subject-icon" aria-hidden="true">{createElement(icon)}</span>
      <span className="dash-subject-tag">{ready ? `${ready} ready` : "Scripted"}</span>
      {art
        ? <img className={`dash-subject-art is-${art}`} src={asset(`app-art/${art}.webp`)} alt="" />
        : <span className="dash-subject-art is-icon" aria-hidden="true">{createElement(icon)}</span>}
      <strong>{subject.name}</strong>
      <span>{subject.chapterCount} chapters • {subject.lessonCount} lessons</span>
      <span className="dash-subject-status">
        {ready ? `${done} of ${ready} watched` : "Browse chapters"}
        {ready && showPercent ? <b>{percent}%</b> : null}
      </span>
      <progress max="100" value={percent} aria-label={`${subject.name} progress`} />
      <span className="kb-round" aria-hidden="true"><FaChevronRight /></span>
    </Link>
  );
}

function Recommended({ lessons }) {
  const { attach, go, overflows, atStart, atEnd } = useSlider();

  return (
    <section className="kb-card kb-panel dash-reco" aria-labelledby="dash-reco">
      <header>
        <h2 id="dash-reco"><span className="dash-spark" aria-hidden="true">✦</span> Recommended for You</h2>
        <Link to="/library" className="kb-btn is-small">Explore More <FaArrowRight aria-hidden="true" /></Link>
      </header>
      {lessons.length ? (
        <>
          {overflows ? <SlideArrow direction={-1} disabled={atStart} onGo={go} label="Previous lessons" className="is-prev" /> : null}
          <ul ref={attach}>
            {lessons.map((l) => {
              const [, tone, icon] = lookFor(l.subject);
              return (
                <li key={l.videoId}>
                  <Link to={lessonHref(l)} className={`reco-card is-${tone}`} title={l.title}>
                    <img src={thumb(l.videoId)} alt="" loading="lazy" onError={hideBroken} />
                    <em className="lesson-chip">{createElement(icon, { "aria-hidden": true })}<span>{l.subject}</span></em>
                    <span className="reco-strip">
                      <strong>{l.title}</strong>
                      {l.duration ? <small><FaPlay aria-hidden="true" /> {Math.max(1, Math.round(toSeconds(l.duration) / 60))} min</small> : null}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {overflows ? <SlideArrow direction={1} disabled={atEnd} onGo={go} label="More lessons" className="is-next" /> : null}
        </>
      ) : (
        <p>You are up to date. New lessons appear here as they are published.</p>
      )}
    </section>
  );
}
