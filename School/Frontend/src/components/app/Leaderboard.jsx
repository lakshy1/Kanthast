import { createElement, useState } from "react";
import { Link } from "react-router-dom";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { FaBolt, FaCircleInfo, FaCrown, FaFire, FaHandshakeAngle, FaMagnifyingGlass, FaPlay, FaBullseye } from "react-icons/fa6";
import Segmented from "./Segmented";
import ParentApproval from "../doubts/ParentApproval";
import Modal from "../ui/Modal";
import { Button } from "../ui";
import { getLeaderboard } from "../../utils/performanceApi";
import { haptic } from "../../native";
import { updateSettings } from "../../utils/authApi";
import { readStoredSettings, writeStoredSettings } from "../../utils/settings";
import { getSchoolClassLabel } from "../../utils/schoolCatalogData";

const PERIODS = [["week", "This week"], ["month", "This month"], ["year", "Past year"]];
const WHEN = { week: "this week", month: "this month", year: "in the past year" };

// Each is a different way to stand out, so recognition is not only for the top of the table.
const AWARDS = [
  { title: "Most lessons", icon: FaPlay, tone: "green", value: (r) => r.totals.lessons, unit: "lessons" },
  { title: "Quiz ace", icon: FaBullseye, tone: "violet", value: (r) => r.totals.correct, unit: "correct" },
  { title: "Streak leader", icon: FaFire, tone: "amber", value: (r) => r.streak, unit: "days" },
  { title: "Top helper", icon: FaHandshakeAngle, tone: "rose", value: (r) => r.totals.accepted * 3 + r.totals.answers, shown: (r) => r.totals.answers, unit: "replies" },
];

const count = (n, unit) => `${n} ${n === 1 ? unit.replace(/ies$/, "y").replace(/s$/, "") : unit}`;

export const Avatar = ({ name, className = "" }) => (
  <i className={`avatar tone-${(name.charCodeAt(0) + name.length) % 6} ${className}`} aria-hidden="true">
    {name.charAt(0).toUpperCase()}
  </i>
);

export default function Leaderboard() {
  const queryClient = useQueryClient();
  const token = localStorage.getItem("kanthastSchoolToken") || "";
  const [period, setPeriod] = useState("week");
  const [open, setOpen] = useState(null); // a row, or "rules"
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const { data, error, isLoading, isPlaceholderData, refetch } = useQuery({
    queryKey: ["leaderboard", token, period],
    queryFn: () => getLeaderboard(period),
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
    refetchOnMount: "always",
    retry: false,
    meta: { persist: false },
  });

  const setJoined = async (leaderboardVisible) => {
    setSaving(true);
    try {
      const result = await updateSettings(token, { leaderboardVisible });
      writeStoredSettings(result.settings || { ...readStoredSettings(), leaderboardVisible });
      queryClient.removeQueries({ queryKey: ["schoolSettingsBundle"] });
      await queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
      toast.success(leaderboardVisible ? "You’re on the leaderboard" : "You’ve left the leaderboard");
      if (leaderboardVisible) haptic("success");
    } catch (err) {
      toast.error(err.message || "That didn’t save. Try again.");
    } finally {
      setSaving(false);
    }
  };

  if (error?.code === "consent_required") {
    return (
      <section className="kb-card lb-gate" aria-labelledby="lb-gate-title">
        <h2 id="lb-gate-title">Ask a parent to approve</h2>
        <p>
          The leaderboard shows students in your class to each other, so a parent or guardian approves it first. Classmates only
          ever see a first name, points, streak and activity totals, and only for students who choose to join.
        </p>
        <ParentApproval compact onApproved={() => refetch()} />
      </section>
    );
  }
  if (error) {
    const needsClass = error.code === "class_required";
    return (
      <div className="kb-card kb-panel perf-error" role="alert">
        <p>{needsClass ? "Choose your class to see its leaderboard." : `We couldn’t load the leaderboard. ${error.message}`}</p>
        {needsClass ? <Link to="/doubts/class" className="kb-btn is-primary">Choose my class</Link> : <button type="button" className="kb-btn" onClick={() => refetch()}>Try again</button>}
      </div>
    );
  }
  if (isLoading || !data) return <div className="kb-card perf-skeleton" role="status"><span className="sr-only">Loading the leaderboard</span></div>;

  const { rows, you, joined, hidden, onBoard, classSize, schoolClass } = data;
  const classLabel = getSchoolClassLabel(schoolClass);
  const scorers = rows.filter((r) => r.rank);
  const resting = rows.filter((r) => !r.rank);
  const podium = scorers.slice(0, 3);
  const best = Math.max(scorers[0]?.points || 0, you.points, 1);
  const needle = search.trim().toLowerCase();
  const match = (r) => !needle || r.name.toLowerCase().includes(needle);
  const awards = AWARDS.map((award) => {
    const winner = rows.reduce((top, r) => (award.value(r) > (top ? award.value(top) : 0) ? r : top), null);
    return { ...award, winner };
  });

  return (
    <div className={`lb${isPlaceholderData ? " is-stale" : ""}`}>
      <div className="lb-bar">
        <Segmented label="Leaderboard period" panel=".lb-board" options={PERIODS} value={period} onChange={setPeriod} />
        <p>
          <b>{classLabel}</b> · {onBoard} of {classSize} {classSize === 1 ? "student has" : "students have"} joined
        </p>
        <button type="button" className="kb-btn" onClick={() => setOpen("rules")}><FaCircleInfo aria-hidden="true" /> How points work</button>
        {joined ? <button type="button" className="kb-btn" disabled={saving} onClick={() => setJoined(false)}>Leave</button> : null}
      </div>

      <div className="lb-board" data-busy={isPlaceholderData || undefined}>
        {!joined ? (
          <section className="kb-card lb-join">
            <div>
              <h2>{hidden ? "Your profile is private" : "Join your class leaderboard"}</h2>
              <p>
                {hidden
                  ? "Private profiles never appear here. Change your profile visibility in Settings to join."
                  : "Classmates will see your first name, points, streak and activity totals. Never your surname, email or phone. You can leave whenever you like."}
              </p>
            </div>
            {hidden ? (
              <Link to="/settings?section=privacy" className="kb-btn is-primary">Open privacy settings</Link>
            ) : (
              <Button loading={saving} onClick={() => setJoined(true)}>Join the leaderboard</Button>
            )}
          </section>
        ) : null}

        <div className="lb-top">
          <section className="kb-card lb-podium" aria-label={`Top performers ${WHEN[period]}`}>
            <h2><FaCrown aria-hidden="true" /> Top performers</h2>
            {podium.length ? (
              <ol>
                {podium.map((r, i) => (
                  <li key={r.id} className={`place-${i + 1}`}>
                    <button type="button" onClick={() => setOpen(r)}>
                      <Avatar name={r.name} />
                      <strong>{r.isYou ? "You" : r.name}</strong>
                      <span>{r.points} points</span>
                      <b aria-label={`Place ${r.rank}`}>{r.rank}</b>
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="perf-empty">No points {WHEN[period]} yet. One lesson puts someone on top.</p>
            )}
          </section>

          <section className="kb-card lb-you" aria-label="Your standing">
            <div>
              <Avatar name={you.name} />
              <span>
                <small>{joined ? "Your place" : "Where you’d be"}</small>
                <b>{you.rank ? `#${you.rank}` : "—"}</b>
              </span>
            </div>
            <dl>
              <div><dt>Points</dt><dd>{you.points}</dd></div>
              <div><dt>Streak</dt><dd>{you.streak}</dd></div>
              <div><dt>Active days</dt><dd>{you.activeDays}</dd></div>
            </dl>
            <p>
              {!you.points
                ? `Finish a lesson or a quiz to get your first points ${WHEN[period]}.`
                : you.toPass
                  ? `${you.toPass} more ${you.toPass === 1 ? "point" : "points"} to move up.`
                  : "You’re at the top. Keep your streak going."}
            </p>
            <Link to="/library" className="kb-btn is-primary"><FaBolt aria-hidden="true" /> Earn points</Link>
          </section>
        </div>

        <ul className="lb-awards" aria-label={`Class highlights ${WHEN[period]}`}>
          {awards.map(({ title, icon, tone, winner, value, shown, unit }) => (
            <li key={title} className={`kb-card is-${tone}`}>
              <i aria-hidden="true">{createElement(icon)}</i>
              <span>
                <small>{title}</small>
                {winner ? (
                  <>
                    <b>{winner.isYou ? "You" : winner.name}</b>
                    <em>{count((shown || value)(winner), unit)}</em>
                  </>
                ) : (
                  <em>Open to anyone</em>
                )}
              </span>
            </li>
          ))}
        </ul>

        <section className="kb-card perf-card lb-list" aria-labelledby="lb-all">
          <header>
            <div>
              <h2 id="lb-all">Everyone on the board</h2>
              <p>Select a classmate to see their study card.</p>
            </div>
            {rows.length > 8 ? (
              <div className="pg-search">
                <FaMagnifyingGlass aria-hidden="true" />
                <input type="search" aria-label="Find a classmate" placeholder="Find a classmate..." value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
            ) : null}
          </header>
          <ol>
            {scorers.filter(match).map((r) => <Row key={r.id} row={r} best={best} onOpen={setOpen} />)}
          </ol>
          {resting.some(match) ? (
            <>
              <h3>No points {WHEN[period]} yet</h3>
              <ul className="lb-resting">
                {resting.filter(match).map((r) => (
                  <li key={r.id}>
                    <button type="button" onClick={() => setOpen(r)}><Avatar name={r.name} /> {r.isYou ? "You" : r.name}</button>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          {!rows.length ? <p className="perf-empty">Nobody has joined yet. Be the first.</p> : null}
          {rows.length && !rows.some(match) ? <p className="perf-empty" role="status">No classmate called “{search.trim()}”.</p> : null}
        </section>
      </div>

      <Modal open={open === "rules"} onClose={() => setOpen(null)} title="How points work" description="Points come from work Kanthast has recorded. The same lesson, question or card counts once a day.">
        <ul className="lb-rules">
          {Object.entries(data.pointRules).map(([key, rule]) => (
            <li key={key}><span>{rule.label}</span><b>{rule.points} points</b><small>up to {rule.cap} a day</small></li>
          ))}
        </ul>
        <p className="lb-note">The week starts on Monday and the month on the 1st, India time.</p>
      </Modal>

      <Modal
        open={Boolean(open?.id)}
        onClose={() => setOpen(null)}
        title={open?.isYou ? "Your study card" : open?.name}
        description={open?.id ? `${classLabel} · ${WHEN[period]}` : ""}
        size="sm"
      >
        {open?.id ? <StudyCard row={open} rules={data.pointRules} /> : null}
      </Modal>
    </div>
  );
}

function Row({ row, best, onOpen }) {
  return (
    <li>
      <button type="button" className={row.isYou ? "is-you" : ""} onClick={() => onOpen(row)}>
        <b>{row.rank}</b>
        <Avatar name={row.name} />
        <span>
          <strong>{row.isYou ? `${row.name} (you)` : row.name}</strong>
          <small>{row.activeDays} active {row.activeDays === 1 ? "day" : "days"}</small>
        </span>
        <progress max={best} value={row.points} aria-hidden="true" />
        <em title="Day streak"><FaFire aria-hidden="true" /> {row.streak}<span className="sr-only"> day streak</span></em>
        <i>{row.points}<small> pts</small></i>
      </button>
    </li>
  );
}

function StudyCard({ row, rules }) {
  return (
    <div className="lb-card">
      <div>
        <Avatar name={row.name} />
        <dl>
          <div><dt>Place</dt><dd>{row.rank ? `#${row.rank}` : "—"}</dd></div>
          <div><dt>Points</dt><dd>{row.points}</dd></div>
          <div><dt>Streak</dt><dd>{row.streak}</dd></div>
          <div><dt>Active days</dt><dd>{row.activeDays}</dd></div>
        </dl>
      </div>
      <ul>
        {Object.entries(rules).map(([key, rule]) => (
          <li key={key}><span>{rule.label}</span><b>{row.totals[key]}</b></li>
        ))}
      </ul>
    </div>
  );
}
