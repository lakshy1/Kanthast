/**
 * Lecture progress: position, not just completion.
 *
 * The product previously stored only `kanthastWatched[videoId] = true`, so a
 * student who closed a lecture at minute 38 restarted it at zero. This adds
 * per-lecture playback position plus a "last watched" pointer, which is what
 * the Dashboard's Continue-watching card reads.
 *
 * Kept in localStorage alongside the existing watched map so nothing
 * server-side has to change.
 */

import { apiFetch } from "./apiBase";

const WATCHED_KEY = "kanthastSchoolWatched";
const OWNER_KEY = "kanthastSchoolProgressOwner"; // whose progress this browser holds
const POSITION_KEY = "kanthastSchoolProgress";
const LAST_KEY = "kanthastSchoolLastWatched";
const STUDY_KEY = "kanthastSchoolStudyLog"; // { "YYYY-MM-DD": seconds played }

// Below this we treat playback as "not really started"; above the completion
// ratio we stop offering a resume so the user isn't sent to the credits.
const MIN_RESUME_SECONDS = 15;
const COMPLETE_RATIO = 0.95;

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota or private mode — progress is a convenience, never block playback */
  }
}

/** The student's local calendar day, "YYYY-MM-DD". */
export function dayKey(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const readStudyLog = () => readJson(STUDY_KEY, {});

// Only small forward steps count as playback; a bigger jump is a seek.
// shortcut: per browser and in video time (2x speed counts double); move to the server if it must follow the account.
function logStudy(step) {
  if (!(step > 0 && step <= 15)) return;
  const log = readStudyLog();
  log[dayKey()] = (log[dayKey()] || 0) + step;
  // The dashboard shows this week and last week only.
  writeJson(STUDY_KEY, Object.fromEntries(Object.entries(log).sort().slice(-21)));
}

export function readProgressMap() {
  return readJson(POSITION_KEY, {});
}

/** Position for one lecture: { seconds, duration, updatedAt } or null. */
export function getProgress(videoId) {
  if (!videoId) return null;
  return readProgressMap()[videoId] || null;
}

/**
 * The second offset to resume from, or 0 when the lecture is unstarted,
 * effectively finished, or too close to the beginning to bother.
 */
export function getResumeSeconds(videoId) {
  const entry = getProgress(videoId);
  if (!entry?.seconds || !entry?.duration) return 0;
  if (entry.seconds < MIN_RESUME_SECONDS) return 0;
  if (entry.seconds / entry.duration >= COMPLETE_RATIO) return 0;
  return Math.floor(entry.seconds);
}

/** Persist playback position. Callers throttle this (~5s) via shouldPersist. */
export function saveProgress(videoId, seconds, duration, meta = {}) {
  if (!videoId || !Number.isFinite(seconds) || !Number.isFinite(duration)) return;
  if (duration <= 0) return;

  const map = readProgressMap();
  logStudy(Math.floor(seconds) - (map[videoId]?.seconds ?? Math.floor(seconds)));
  map[videoId] = {
    seconds: Math.floor(seconds),
    duration: Math.floor(duration),
    updatedAt: Date.now(),
  };
  writeJson(POSITION_KEY, map);

  pushProgress([{ videoId, seconds: Math.floor(seconds), duration: Math.floor(duration), watched: Boolean(readJson(WATCHED_KEY, {})[videoId]), updatedAt: Date.now(), meta }]);

  // Pointer for the Dashboard's resume card.
  if (seconds / duration < COMPLETE_RATIO) {
    writeJson(LAST_KEY, {
      videoId,
      seconds: Math.floor(seconds),
      duration: Math.floor(duration),
      updatedAt: Date.now(),
      ...meta,
    });
  }
}

/** True roughly every `everySeconds` of playback, to avoid a write per tick. */
export function shouldPersist(seconds, everySeconds = 5) {
  return Math.floor(seconds) % everySeconds === 0;
}

/**
 * The lecture to offer as "Continue watching", or null.
 * Cleared automatically once that lecture is marked complete.
 */
export function getLastWatched() {
  const last = readJson(LAST_KEY, null);
  if (!last?.videoId) return null;

  const watched = readJson(WATCHED_KEY, {});
  if (watched[last.videoId]) return null;

  const remaining = Math.max(0, (last.duration || 0) - (last.seconds || 0));
  return {
    ...last,
    remainingSeconds: remaining,
    percent: last.duration
      ? Math.min(100, Math.round((last.seconds / last.duration) * 100))
      : 0,
  };
}

export function clearLastWatched() {
  try {
    localStorage.removeItem(LAST_KEY);
  } catch {
    /* no-op */
  }
}

/** "14:32 remaining" / "1h 04m remaining" */
export function formatRemaining(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;

  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, "0")}m remaining`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")} remaining`;
}

// ── Following the account ───────────────────────────────────────────────────
// The server keeps each student's progress; this browser keeps a copy so screens open instantly and work offline.

const authHeaders = () => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${localStorage.getItem("kanthastSchoolToken") || ""}`,
});

async function postProgress(items) {
  const r = await apiFetch("/progress/sync", { method: "POST", headers: authHeaders(), body: JSON.stringify({ items }) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.success) throw new Error(data.message || "Could not sync progress");
  return data.items;
}

/** Saves a change to the server. A failure is fine: the next hydrate uploads it again. */
export function pushProgress(items) {
  if (!localStorage.getItem("kanthastSchoolToken")) return;
  postProgress(items).catch(() => {});
}

/** "Mark as watched" and its undo, stamped now so the newest change wins on every device. */
export function pushWatched(videoId, watched) {
  const p = readProgressMap()[videoId];
  pushProgress([{ videoId, seconds: p?.seconds || 0, duration: p?.duration || 0, watched, updatedAt: Date.now() }]);
}

/** What this browser has, as sync rows. Rows without a time (older saves) never beat the server's. */
export function localItems() {
  const watched = readJson(WATCHED_KEY, {});
  const map = readProgressMap();
  const last = readJson(LAST_KEY, null);
  return [...new Set([...Object.keys(watched), ...Object.keys(map)])].map((videoId) => ({
    videoId,
    seconds: map[videoId]?.seconds || 0,
    duration: map[videoId]?.duration || 0,
    watched: Boolean(watched[videoId]),
    updatedAt: map[videoId]?.updatedAt || 0,
    meta: last?.videoId === videoId ? last : undefined,
  }));
}

/** Folds the server's rows into this browser: the newer side wins for each lecture. */
export function mergeServerItems(items) {
  const watched = readJson(WATCHED_KEY, {});
  const map = readProgressMap();
  let newest = null;
  for (const s of items) {
    if (s.updatedAt >= (map[s.videoId]?.updatedAt || 0)) {
      if (s.duration) map[s.videoId] = { seconds: s.seconds, duration: s.duration, updatedAt: s.updatedAt };
      if (s.watched) watched[s.videoId] = true;
      else delete watched[s.videoId];
    }
    if (!s.watched && s.meta?.title && s.seconds > 0 && s.updatedAt > (newest?.updatedAt || 0)) newest = s;
  }
  writeJson(WATCHED_KEY, watched);
  writeJson(POSITION_KEY, map);
  const last = readJson(LAST_KEY, null);
  if (newest && newest.updatedAt > (last?.updatedAt || 0) && !watched[newest.videoId]) {
    writeJson(LAST_KEY, { ...newest.meta, videoId: newest.videoId, seconds: newest.seconds, duration: newest.duration, updatedAt: newest.updatedAt });
  }
}

/** A different student than last time starts clean: this browser's copy is not theirs. Call at sign-in, before any screen reads it. */
export function claimProgressFor(userId) {
  if (!userId) return;
  const owner = localStorage.getItem(OWNER_KEY);
  if (owner && owner !== userId) {
    [WATCHED_KEY, POSITION_KEY, LAST_KEY, STUDY_KEY, "kanthastSchoolStreak", "kanthastSchoolStreakSeen"].forEach((k) => localStorage.removeItem(k));
  }
  localStorage.setItem(OWNER_KEY, userId);
}

/**
 * Run after sign-in and on app start: uploads what only this browser has, then receives the rest.
 */
export async function hydrateProgress() {
  let userId = "";
  try {
    userId = JSON.parse(localStorage.getItem("kanthastSchoolUser") || "{}")?._id || "";
  } catch { /* signed out */ }
  if (!userId) return null;
  claimProgressFor(userId);
  const items = await postProgress(localItems());
  mergeServerItems(items);
  return Date.now();
}
