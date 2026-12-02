import { createElement, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { FiAward, FiCalendar, FiEdit2, FiEye, FiEyeOff, FiPlayCircle, FiSettings, FiZap } from "react-icons/fi";
import { FaFire } from "react-icons/fa6";
import Seo from "../components/Seo";
import PageHeader from "../components/app/PageHeader";
import { Badges } from "../components/app/Journey";
import { Avatar } from "../components/app/Leaderboard";
import { ActivityHeatmap } from "../components/ui/ActivityHeatmap";
import { Button, Select } from "../components/ui";
import { getProfile, updateProfile } from "../utils/authApi";
import { trackAnalyticsEvent, useAppSettings } from "../utils/settings";
import useStudyData from "../utils/useStudyData";
import useLessonProgress from "../utils/useLessonProgress";
import { isApp } from "../native";
import { buildSchoolSubjects, readWatched, summarize } from "../utils/learning";
import useLiveVideos from "../utils/useLiveVideos";
import { dayKey } from "../utils/progress";
import { getSchoolClassLabel, getSelectedSchoolClass } from "../utils/schoolCatalogData";

const MAX_ABOUT = 500;

function formatDate(value) {
  if (!value) return "Not added";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not added";
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

// The server stores a date of birth as midnight UTC, so the UTC day is the one that was typed.
function toInputDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

const mask = (value, kind) => {
  if (!value) return "Not added";
  if (kind === "email") {
    const [name, domain] = value.split("@");
    return domain ? `${name.slice(0, 2)}***@${domain}` : value;
  }
  return `${String(value).slice(0, 2)}******`;
};

const formFrom = (profile) => ({
  about: profile?.about || "",
  gender: profile?.gender || "",
  dateOfBirth: toInputDate(profile?.dateOfBirth),
});

export default function Profile() {
  const token = localStorage.getItem("kanthastSchoolToken");
  const settings = useAppSettings();
  const queryClient = useQueryClient();
  const localUser = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("kanthastSchoolUser") || "null");
    } catch {
      return null;
    }
  }, []);

  const [form, setForm] = useState(() => formFrom(null));
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["profile", token],
    queryFn: () => getProfile(token),
    enabled: Boolean(token),
    staleTime: 2 * 60 * 1000,
  });
  const user = data?.user || localUser;
  const profile = data?.profile || null;
  const study = useStudyData();
  useLessonProgress(); // re-renders when this account's progress arrives
  const classValue = getSelectedSchoolClass();
  const liveVersion = useLiveVideos();
  const subjects = useMemo(
    () => buildSchoolSubjects(classValue),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [classValue, liveVersion]
  );

  useEffect(() => {
    if (data?.user) localStorage.setItem("kanthastSchoolUser", JSON.stringify(data.user));
  }, [data]);

  const startEditing = () => {
    setForm(formFrom(profile));
    setEditing(true);
  };
  const saved = formFrom(profile);
  const hasChanges = Object.keys(saved).some((key) => saved[key] !== form[key]);

  const save = async (event) => {
    event.preventDefault();
    if (!token || !hasChanges) return;
    setSaving(true);
    try {
      const result = await updateProfile(token, {
        about: form.about,
        gender: form.gender || null,
        dateOfBirth: form.dateOfBirth || null,
        contactNumber: profile?.contactNumber || user?.contactNumber || "",
      });
      queryClient.setQueryData(["profile", token], (prev) => ({
        ...(prev || {}),
        user: result.user || user,
        profile: result.profile || profile,
      }));
      trackAnalyticsEvent("profile_updated", { userId: result.user?._id });
      toast.success("Profile updated");
      setEditing(false);
    } catch (err) {
      toast.error(err.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  const name = `${user?.firstName || "Student"} ${user?.lastName || ""}`.trim();
  const classLabel = getSchoolClassLabel(user?.schoolClass || classValue);
  const joinedAt = user?.joinedAt || (user?._id ? new Date(parseInt(user._id.substring(0, 8), 16) * 1000) : null);
  const open = settings.profileVisibility === "public" || revealed;
  const email = user?.email || "";
  const phone = profile?.contactNumber || user?.contactNumber || "";
  const summary = summarize(subjects, readWatched());
  const days = study.activity?.days || [];
  const points = days.reduce((n, d) => n + d.points, 0);
  const joinedBoard = settings.leaderboardVisible && settings.profileVisibility !== "private";
  const calendar = days.map((d) => ({ date: d.date, value: d.actions }));

  const stats = [
    { tone: "blue", icon: FiZap, label: "Points, past year", value: study.isLoading ? "…" : study.activity ? points : "—" },
    { tone: "amber", icon: FaFire, label: "Day streak", value: study.streak },
    { tone: "green", icon: FiPlayCircle, label: "Lessons watched, past year", value: study.isLoading ? "…" : study.activity ? days.reduce((n, d) => n + d.lessons, 0) : "—" },
    { tone: "violet", icon: FiCalendar, label: "Active days", value: study.isLoading ? "…" : study.activity ? days.filter((d) => d.actions).length : "—" },
  ];

  const details = [
    ["First name", user?.firstName || "Not added"],
    ["Last name", user?.lastName || "Not added"],
    ["Email", open ? email || "Not added" : mask(email, "email")],
    ["Contact number", open ? phone || "Not added" : mask(phone)],
  ];

  return (
    <div className="dash prof">
      <Seo title="My profile | Kanthast School" description="Your Kanthast School profile, study totals and achievements." path="/profile" noindex />
      <PageHeader title="My" accent="Profile." subtitle="Who you are on Kanthast, and what you’ve done so far.">
        <Link to="/performance" className="kb-btn"><FiAward aria-hidden="true" /> Performance</Link>
        <Link to="/settings" className="kb-btn"><FiSettings aria-hidden="true" /> Settings</Link>
      </PageHeader>

      {error && !data ? (
        <div className="kb-card kb-panel perf-error" role="alert">
          <p>We couldn’t load your profile. {error.message}</p>
          <button type="button" className="kb-btn" onClick={() => refetch()}>Try again</button>
        </div>
      ) : null}

      <section className="prof-hero" aria-label="Summary">
        <Avatar name={name} className="prof-avatar" />
        <div className="prof-name">
          <h2>{name}</h2>
          <p>
            <b>{classLabel}</b>
            {user?.subscriptionPurchased ? <b className="is-pro"><FiAward aria-hidden="true" /> Pro</b> : null}
            <span>Joined {formatDate(joinedAt)}</span>
          </p>
        </div>
        <Badges summary={summary} streak={study.streak} log={study.log} />
      </section>

      <ul className="perf-stats">
        {stats.map(({ tone, icon, label, value }) => (
          <li key={label} className={`kb-card stat is-${tone}`}>
            <i aria-hidden="true">{createElement(icon)}</i>
            <span>{label}</span>
            <b>{value}</b>
          </li>
        ))}
      </ul>

      <div className="prof-grid">
        <form className="kb-card perf-card prof-about" onSubmit={save} aria-labelledby="prof-about">
          <header>
            <div>
              <h2 id="prof-about">About me</h2>
              <p>Only you see this.</p>
            </div>
            {!editing ? (
              <button type="button" className="kb-btn" onClick={startEditing} disabled={isLoading || !data}><FiEdit2 aria-hidden="true" /> Edit</button>
            ) : null}
          </header>
          {editing ? (
            <>
              <label className="label" htmlFor="prof-bio">Bio</label>
              <textarea
                id="prof-bio"
                className="field"
                rows={4}
                maxLength={MAX_ABOUT}
                value={form.about}
                onChange={(e) => setForm((prev) => ({ ...prev, about: e.target.value }))}
                placeholder="Your goals, what you’re good at, how you like to learn..."
                autoFocus
              />
              <small className="prof-count">{form.about.length}/{MAX_ABOUT}</small>
              <div className="prof-fields">
                <Select
                  label="Gender"
                  value={form.gender}
                  onChange={(gender) => setForm((prev) => ({ ...prev, gender }))}
                  options={[{ value: "", label: "Prefer not to say" }, "Male", "Female", "Other"]}
                />
                <div>
                  <label className="label" htmlFor="prof-dob">Date of birth</label>
                  <input
                    id="prof-dob"
                    type="date"
                    className="field"
                    autoComplete="bday"
                    max={dayKey()}
                    value={form.dateOfBirth}
                    onChange={(e) => setForm((prev) => ({ ...prev, dateOfBirth: e.target.value }))}
                  />
                </div>
              </div>
              <div className="set-actions">
                <Button type="button" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
                <Button type="submit" disabled={!hasChanges} loading={saving} loadingText="Saving...">Save changes</Button>
              </div>
            </>
          ) : (
            <>
              <p className={profile?.about ? "prof-bio" : "prof-bio is-empty"}>
                {isLoading ? "Loading…" : profile?.about || "No bio yet. Add your goals and how you like to learn."}
              </p>
              <dl className="prof-facts">
                <div><dt>Gender</dt><dd>{profile?.gender || "Not added"}</dd></div>
                <div><dt>Date of birth</dt><dd>{formatDate(profile?.dateOfBirth)}</dd></div>
              </dl>
            </>
          )}
        </form>

        <section className="kb-card perf-card" aria-labelledby="prof-details">
          <header>
            <div>
              <h2 id="prof-details">Account details</h2>
              <p>Change these in <Link to="/settings">Settings</Link>.</p>
            </div>
            {settings.profileVisibility !== "public" ? (
              <button type="button" className="kb-btn" aria-pressed={revealed} onClick={() => setRevealed((v) => !v)}>
                {revealed ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />} {revealed ? "Hide" : "Show"}
              </button>
            ) : null}
          </header>
          <dl className="prof-facts is-list">
            {details.map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
            <div>
              <dt>Plan</dt>
              <dd>
                {user?.subscriptionPurchased ? `Pro until ${formatDate(user.subscriptionValidTill)}` : isApp ? "Free" : <Link to="/subscription">See plans</Link>}
              </dd>
            </div>
          </dl>
        </section>

        <section className="kb-card perf-card prof-activity" aria-labelledby="prof-activity">
          <header>
            <div>
              <h2 id="prof-activity">Recent activity</h2>
              <p>Your last months of study.</p>
            </div>
            <Link to="/performance" className="kb-btn">See all</Link>
          </header>
          {study.isLoading ? (
            <div className="perf-skeleton" role="status"><span className="sr-only">Loading activity</span></div>
          ) : (
            <ActivityHeatmap data={calendar} endDate={study.activity?.today || dayKey()} weeks={26} weekStart={1} maxCell={22} unit="activities" color="var(--kb-blue)" animated={!settings.reduceMotion} />
          )}
        </section>

        <section className="kb-card perf-card prof-preview" aria-labelledby="prof-preview">
          <header>
            <div>
              <h2 id="prof-preview">What classmates see</h2>
              <p>{joinedBoard ? "This is your card on the class leaderboard." : "Nothing yet: you are not on the leaderboard."}</p>
            </div>
          </header>
          <div className={`prof-card${joinedBoard ? "" : " is-off"}`}>
            <Avatar name={user?.firstName || "S"} />
            <span>
              <b>{user?.firstName || "Student"}</b>
              <small>{classLabel}</small>
            </span>
            <em><FaFire aria-hidden="true" /> {study.activity?.streak?.current ?? 0}</em>
          </div>
          <Link to="/performance?tab=leaderboard" className="kb-btn">
            {joinedBoard ? "Open the leaderboard" : "See the leaderboard"}
          </Link>
        </section>
      </div>
    </div>
  );
}
