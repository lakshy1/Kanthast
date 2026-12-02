import { useState } from "react";
import { FaChartSimple, FaCircleCheck, FaFire, FaPlay } from "react-icons/fa6";
import { formatStudy, studyWeek } from "../../utils/learning";

// shortcut: one fixed weekly goal for everyone; make it a setting if students ask to change it.
const WEEKLY_GOAL_SECONDS = 60 * 60;

/** "Your Learning Journey": overall ring, week totals and a bar per day. */
export function JourneyCard({ summary, streak, log, showPercent = true }) {
  const [weeksAgo, setWeeksAgo] = useState(0);
  const week = studyWeek(weeksAgo, new Date(), log);
  const total = week.reduce((n, d) => n + d.seconds, 0);
  const peak = Math.max(...week.map((d) => d.seconds), 1);

  return (
    <section className="kb-card kb-journey" aria-labelledby="kb-journey-title">
      <header>
        <h2 id="kb-journey-title"><FaChartSimple aria-hidden="true" /> Your Learning Journey</h2>
        <select aria-label="Week shown" value={weeksAgo} onChange={(e) => setWeeksAgo(Number(e.target.value))}>
          <option value={0}>This Week</option>
          <option value={1}>Last Week</option>
        </select>
      </header>
      <div className="kb-journey-body">
        <figure>
          <div
            className="kb-ring"
            style={{ "--p": summary.percent }}
            role="img"
            aria-label={`${summary.done} of ${summary.videos.length} lessons watched`}
          >
            <b>{showPercent ? `${summary.percent}%` : `${summary.done}/${summary.videos.length}`}</b>
          </div>
          <figcaption>Overall Progress</figcaption>
        </figure>
        <ul>
          <li>
            <i className="is-time"><FaPlay aria-hidden="true" /></i>
            <span><b>{formatStudy(total)}</b>Study Time</span>
          </li>
          <li>
            <i className="is-done"><FaCircleCheck aria-hidden="true" /></i>
            <span><b>{summary.chaptersDone}/{summary.chapterTotal}</b>Chapters</span>
          </li>
          <li>
            <i className="is-fire"><FaFire aria-hidden="true" /></i>
            <span className="is-inline"><b>{streak}</b> Day Streak</span>
          </li>
        </ul>
        <ol className="kb-bars" aria-label="Study time by day">
          {week.map((d) => (
            <li key={d.label} className={d.today ? "is-today" : ""} title={`${d.label}: ${formatStudy(d.seconds)}`}>
              <i aria-hidden="true"><s style={{ height: `${(d.seconds / peak) * 100}%` }} /></i>
              <span aria-hidden="true">{d.label}</span>
              <em className="sr-only">{d.label}: {formatStudy(d.seconds)}</em>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Three medallions, each earned from the student's own activity; hover or focus tells the story. */
export function Badges({ summary, streak, log }) {
  const minutes = Math.floor(studyWeek(0, new Date(), log).reduce((n, d) => n + d.seconds, 0) / 60);
  const goal = WEEKLY_GOAL_SECONDS / 60;
  const badges = [
    {
      art: "badge-star", count: streak, earned: streak > 0,
      title: streak ? `${streak} day streak` : "No streak yet",
      hint: streak ? "Study something tomorrow to keep it going." : "Watch a lesson or answer a quiz today to start one.",
    },
    {
      art: "badge-crown", count: summary.done, earned: summary.done > 0,
      title: summary.done === 1 ? "1 lesson done" : `${summary.done} lessons done`,
      hint: summary.done ? `Out of ${summary.videos.length} lessons ready to watch.` : "Finish a lesson to earn this badge.",
    },
    {
      art: "badge-target", count: minutes >= goal ? "✓" : `${minutes}/${goal}`, earned: minutes >= goal,
      title: minutes >= goal ? "Weekly goal achieved" : "Weekly goal",
      hint: minutes >= goal ? `You studied ${minutes} minutes this week.` : `${minutes} of ${goal} minutes studied this week.`,
    },
  ];
  return (
    <ul className="kb-badges" aria-label="Your achievements">
      {badges.map((b) => (
        <li key={b.art} className={b.earned ? "" : "is-locked"}>
          <button
            type="button"
            aria-label={b.title}
            aria-describedby={`${b.art}-tip`}
            onKeyDown={(e) => { if (e.key === "Escape") e.currentTarget.blur(); }}
          >
            <img src={`${import.meta.env.BASE_URL}app-art/${b.art}.webp`} alt="" width="82" height="80" />
            <small aria-hidden="true">{b.count}</small>
          </button>
          <span role="tooltip" id={`${b.art}-tip`}>
            <b>{b.title}</b>
            {b.hint}
          </span>
        </li>
      ))}
    </ul>
  );
}
