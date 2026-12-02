import { createElement, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FaBolt, FaBullseye, FaFire, FaPlay } from "react-icons/fa6";
import Seo from "../components/Seo";
import PageHeader from "../components/app/PageHeader";
import Segmented from "../components/app/Segmented";
import Leaderboard from "../components/app/Leaderboard";
import { Badges } from "../components/app/Journey";
import { ActivityHeatmap } from "../components/ui/ActivityHeatmap";
import useLiveVideos from "../utils/useLiveVideos";
import useStudyData from "../utils/useStudyData";
import useLessonProgress from "../utils/useLessonProgress";
import { useAppSettings } from "../utils/settings";
import { dayKey } from "../utils/progress";
import { buildSchoolSubjects, formatStudy, readWatched, studyWeek, summarize } from "../utils/learning";
import { lookFor } from "../utils/subjectLooks";
import { weekInsights } from "../utils/insights";
import { getSelectedSchoolClass, hasPaidForSchoolClass } from "../utils/schoolCatalogData";
import { PAYMENTS_OPEN } from "../config/launch";

const TABS = [["overview", "Overview"], ["leaderboard", "Leaderboard"]];

export default function Performance() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "leaderboard" ? "leaderboard" : "overview";
  const classValue = getSelectedSchoolClass();
  const paid = hasPaidForSchoolClass() || !PAYMENTS_OPEN;
  const liveVersion = useLiveVideos();
  const subjects = useMemo(
    () => (paid ? buildSchoolSubjects(classValue) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [classValue, paid, liveVersion]
  );
  const study = useStudyData();
  useLessonProgress(); // re-renders when this account's progress arrives
  const watched = readWatched();
  const summary = summarize(subjects, watched);

  return (
    <div className="dash perf">
      <Seo title="Performance | Kanthast School" description="Your activity, streak, points and class leaderboard." path="/performance" noindex />
      <PageHeader title="Your" accent="Performance." subtitle="See how you study, and where you stand in your class.">
        <Segmented label="Performance view" panel=".perf-view" options={TABS} value={tab} onChange={(next) => setParams(next === "overview" ? {} : { tab: next }, { replace: true })} />
        <Badges summary={summary} streak={study.streak} log={study.log} />
      </PageHeader>
      <div className="perf-view">
        {tab === "leaderboard" ? <Leaderboard /> : <Overview study={study} subjects={subjects} watched={watched} />}
      </div>
    </div>
  );
}

function Overview({ study, subjects, watched }) {
  const settings = useAppSettings();
  const [mode, setMode] = useState("calendar");
  const { activity, log, streak, isLoading, error, retry } = study;
  const week = weekInsights(activity);
  const studied = studyWeek(0, new Date(), log).reduce((n, d) => n + d.seconds, 0);
  const calendar = useMemo(() => (activity?.days || []).map((d) => ({ date: d.date, value: d.actions })), [activity]);

  const stats = [
    {
      tone: "blue", icon: FaBolt, label: "Points this week", value: week.points,
      note: week.change === 0 ? "Same as this time last week" : `${week.change > 0 ? "▲" : "▼"} ${Math.abs(week.change)} against this time last week`,
    },
    { tone: "amber", icon: FaFire, label: "Day streak", value: streak, note: `Longest: ${Math.max(activity?.streak?.longest || 0, streak)} days` },
    { tone: "green", icon: FaPlay, label: "Lessons this week", value: week.totals.lessons, note: `${formatStudy(studied)} of study time` },
    {
      tone: "violet", icon: FaBullseye, label: "Quiz accuracy", value: week.accuracy === null ? "—" : `${week.accuracy}%`,
      note: week.totals.questions ? `${week.totals.correct} of ${week.totals.questions} this week` : "Answer a quiz to see it",
    },
  ];

  return (
    <>
      {error && !activity ? (
        <div className="kb-card kb-panel perf-error" role="alert">
          <p>We couldn’t load your activity. {error.message}</p>
          <button type="button" className="kb-btn" onClick={() => retry()}>Try again</button>
        </div>
      ) : null}

      <ul className="perf-stats" aria-busy={isLoading}>
        {stats.map(({ tone, icon, label, value, note }) => (
          <li key={label} className={`kb-card stat is-${tone}`}>
            <i aria-hidden="true">{createElement(icon)}</i>
            <span>{label}</span>
            <b>{isLoading ? "…" : value}</b>
            <small>{isLoading ? "Loading" : note}</small>
          </li>
        ))}
      </ul>

      <section className="kb-card perf-card" aria-labelledby="perf-activity">
        <header>
          <div>
            <h2 id="perf-activity">{mode === "calendar" ? "Activity" : "When you study"}</h2>
            <p>Lessons, quiz answers, flashcards, voice answers and doubt replies.</p>
          </div>
          <Segmented label="Activity chart" panel=".perf-chart" options={[["calendar", "Calendar"], ["hours", "Study hours"]]} value={mode} onChange={setMode} />
        </header>
        <div className="perf-chart">
          {isLoading ? (
            <div className="perf-skeleton" role="status"><span className="sr-only">Loading activity</span></div>
          ) : (
            <ActivityHeatmap
              key={mode}
              mode={mode}
              data={calendar}
              matrix={activity?.hours}
              endDate={activity?.today || dayKey()}
              weekStart={1}
              maxCell={22}
              unit="activities"
              color="var(--kb-blue)"
              animated={!settings.reduceMotion}
            />
          )}
        </div>
      </section>

      <div className="perf-split">
        <section className="kb-card perf-card" aria-labelledby="perf-points">
          <header>
            <div>
              <h2 id="perf-points">This week’s points</h2>
              <p>Each kind counts up to a daily limit, so steady days beat one long one.</p>
            </div>
          </header>
          <ul className="meter-list">
            {week.parts.map((part) => (
              <li key={part.key}>
                <span>{part.label}<small>{part.rule}</small></span>
                <progress max={Math.max(week.points, 1)} value={part.points} aria-label={`${part.label}: ${part.points} points`} />
                <b>{part.points}</b>
              </li>
            ))}
          </ul>
          {!week.parts.length ? <p className="perf-empty">Points appear once your activity loads.</p> : null}
        </section>

        <section className="kb-card perf-card" aria-labelledby="perf-subjects">
          <header>
            <div>
              <h2 id="perf-subjects">Progress by subject</h2>
              <p>Lessons with video that you have finished.</p>
            </div>
          </header>
          <ul className="meter-list">
            {subjects.filter((s) => s.videos.length).map((s) => {
              const done = s.videos.filter((l) => watched[l.videoId]).length;
              const [, tone] = lookFor(s.name);
              return (
                <li key={s.subjectId} className={`is-${tone}`}>
                  <span>{s.name}<small>{done} of {s.videos.length} watched</small></span>
                  <progress max={s.videos.length} value={done} aria-label={`${s.name} progress`} />
                  <b>{Math.round((done / s.videos.length) * 100)}%</b>
                </li>
              );
            })}
          </ul>
          {!subjects.some((s) => s.videos.length) ? <p className="perf-empty">No lessons to track yet.</p> : null}
        </section>
      </div>
    </>
  );
}
