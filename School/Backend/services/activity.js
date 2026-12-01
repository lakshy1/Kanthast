// What a student actually did, read from the server's own records, so a browser cannot invent it.
// Used for the activity heatmap, streaks and the class leaderboard.
import PlaybackLog from "../models/PlaybackLog.js";
import McqSession from "../models/McqSession.js";
import FlashcardSession from "../models/FlashcardSession.js";
import VivaSession from "../models/VivaSession.js";
import DoubtReply from "../models/DoubtReply.js";
import Doubt from "../models/Doubt.js";
import { istDay } from "./doubtQuota.js";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 86_400_000;
export const HISTORY_DAYS = 365; // viewing records are deleted after a year, so nothing older is counted
const MIN_LESSON_SECONDS = 60;

/** Points for one of each thing, and how many of them count in a day. The caps stop grinding. */
export const POINTS = {
  lessons: { points: 10, cap: 10, label: "Lessons watched" },
  correct: { points: 2, cap: 40, label: "Correct quiz answers" },
  cards: { points: 1, cap: 50, label: "Flashcards reviewed" },
  voice: { points: 3, cap: 15, label: "Voice answers" },
  answers: { points: 5, cap: 5, label: "Doubt replies" },
  accepted: { points: 15, cap: 3, label: "Accepted answers" },
};

// Each source yields rows of { user, item, at } plus, where it matters, correct or seconds.
// The same item counts once a day, so replaying a lesson or a question adds nothing.
const SOURCES = {
  lessons: {
    model: PlaybackLog,
    stages: (ids, since) => [
      { $match: { user: { $in: ids }, startedAt: { $gte: since } } },
      // Watched time reported by the player, never more than the server saw pass.
      {
        $project: {
          user: 1, item: "$lessonId", at: "$startedAt",
          seconds: { $min: ["$watchedSeconds", { $divide: [{ $subtract: ["$lastSeenAt", "$startedAt"] }, 1000] }] },
        },
      },
      { $match: { seconds: { $gte: MIN_LESSON_SECONDS } } },
    ],
  },
  questions: {
    model: McqSession,
    stages: (ids, since) => [
      { $match: { user: { $in: ids }, updatedAt: { $gte: since } } },
      { $unwind: "$answers" },
      { $match: { "answers.answeredAt": { $gte: since }, "answers.chosenIndex": { $ne: null } } },
      { $project: { user: 1, item: "$answers.questionId", at: "$answers.answeredAt", correct: "$answers.isCorrect" } },
    ],
  },
  cards: {
    model: FlashcardSession,
    stages: (ids, since) => [
      { $match: { user: { $in: ids }, updatedAt: { $gte: since } } },
      { $unwind: "$cardsReviewed" },
      { $match: { "cardsReviewed.reviewedAt": { $gte: since } } },
      { $project: { user: 1, item: "$cardsReviewed.card", at: "$cardsReviewed.reviewedAt" } },
    ],
  },
  voice: {
    model: VivaSession,
    stages: (ids, since) => [
      { $match: { userId: { $in: ids }, completedAt: { $gte: since } } },
      { $unwind: "$evaluations" },
      { $project: { user: "$userId", item: "$evaluations.questionId", at: "$completedAt" } },
    ],
  },
  // Replies to other students' doubts. Answering your own does not count.
  answers: {
    model: DoubtReply,
    stages: (ids, since) => [
      { $match: { author: { $in: ids }, status: "live", isAI: false, createdAt: { $gte: since } } },
      { $lookup: { from: Doubt.collection.name, localField: "doubt", foreignField: "_id", as: "on" } },
      { $match: { $expr: { $ne: [{ $first: "$on.author" }, "$author"] } } },
      { $project: { user: "$author", item: "$_id", at: "$createdAt" } },
    ],
  },
  accepted: {
    model: Doubt,
    stages: (ids, since) => [
      { $match: { acceptedReply: { $ne: null } } },
      { $lookup: { from: DoubtReply.collection.name, localField: "acceptedReply", foreignField: "_id", as: "reply" } },
      { $unwind: "$reply" },
      { $match: { "reply.author": { $in: ids }, "reply.status": "live", "reply.createdAt": { $gte: since } } },
      { $match: { $expr: { $ne: ["$author", "$reply.author"] } } },
      { $project: { user: "$reply.author", item: "$_id", at: "$reply.createdAt" } },
    ],
  },
};

const ONCE_A_DAY = {
  $group: {
    _id: { user: "$user", day: { $dateToString: { format: "%Y-%m-%d", date: "$at", timezone: "+05:30" } }, item: "$item" },
    at: { $min: "$at" },
    correct: { $max: "$correct" },
    seconds: { $sum: "$seconds" },
  },
};
const PER_DAY = {
  $group: {
    _id: { user: "$_id.user", day: "$_id.day" },
    n: { $sum: 1 },
    correct: { $sum: { $cond: ["$correct", 1, 0] } },
    seconds: { $sum: "$seconds" },
  },
};

const sinceDate = (now = Date.now()) => new Date(now - HISTORY_DAYS * DAY_MS);

const emptyDay = () => ({ lessons: 0, questions: 0, correct: 0, cards: 0, voice: 0, answers: 0, accepted: 0, seconds: 0 });

/** Adds one source's daily rows into Map<userId, Map<day, counts>>. */
function addRows(byUser, type, rows) {
  for (const row of rows) {
    const user = String(row._id.user);
    if (!byUser.has(user)) byUser.set(user, new Map());
    const days = byUser.get(user);
    if (!days.has(row._id.day)) days.set(row._id.day, emptyDay());
    const day = days.get(row._id.day);
    day[type] += row.n;
    if (type === "questions") day.correct += row.correct;
    if (type === "lessons") day.seconds += Math.round(row.seconds);
  }
}

// shortcut: worked out on each request from the raw records; store daily totals once a class reaches a few thousand students.
export async function dailyActivity(userIds, now = Date.now()) {
  const since = sinceDate(now);
  const byUser = new Map();
  await Promise.all(
    Object.entries(SOURCES).map(async ([type, { model, stages }]) => {
      addRows(byUser, type, await model.aggregate([...stages(userIds, since), ONCE_A_DAY, PER_DAY]).allowDiskUse(true));
    })
  );
  return byUser;
}

/** One student's days, plus a weekday (Monday first) by hour grid of when they study. */
export async function ownActivity(userId, now = Date.now()) {
  const since = sinceDate(now);
  const byUser = new Map();
  const hours = Array.from({ length: 7 }, () => Array(24).fill(0));
  await Promise.all(
    Object.entries(SOURCES).map(async ([type, { model, stages }]) => {
      const items = await model.aggregate([...stages([userId], since), ONCE_A_DAY]);
      const daily = new Map();
      for (const { _id, at, correct, seconds } of items) {
        if (!daily.has(_id.day)) daily.set(_id.day, { _id: { user: _id.user, day: _id.day }, n: 0, correct: 0, seconds: 0 });
        const row = daily.get(_id.day);
        row.n += 1;
        row.correct += correct ? 1 : 0;
        row.seconds += seconds || 0;
        // An accepted answer is already counted as a reply at the same time.
        if (type !== "accepted") addHour(hours, at);
      }
      addRows(byUser, type, [...daily.values()]);
    })
  );
  return { days: byUser.get(String(userId)) || new Map(), hours };
}

export function addHour(hours, at) {
  const local = new Date(new Date(at).getTime() + IST_OFFSET_MS);
  hours[(local.getUTCDay() + 6) % 7][local.getUTCHours()] += 1;
}

export const pointsFor = (day) =>
  Object.entries(POINTS).reduce((sum, [type, { points, cap }]) => sum + Math.min(day[type] || 0, cap) * points, 0);

/** How many things were done that day (a correct answer is already one of the questions). */
export const actionsFor = (day) => day.lessons + day.questions + day.cards + day.voice + day.answers;

const shift = (day, by) => new Date(Date.parse(`${day}T00:00:00Z`) + by * DAY_MS).toISOString().slice(0, 10);

/** Current streak (still alive if yesterday was active) and the longest one, in days. */
export function streaks(activeDays, today = istDay()) {
  const set = new Set(activeDays);
  let longest = 0;
  for (const day of set) {
    if (set.has(shift(day, -1))) continue;
    let length = 1;
    while (set.has(shift(day, length))) length += 1;
    longest = Math.max(longest, length);
  }
  let current = 0;
  for (let day = set.has(today) ? today : shift(today, -1); set.has(day); day = shift(day, -1)) current += 1;
  return { current, longest };
}

/** First day counted for a leaderboard period: this week from Monday, this month from the 1st, or the whole year. */
export function periodStart(period, today = istDay()) {
  if (period === "week") return shift(today, -((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7));
  if (period === "month") return `${today.slice(0, 8)}01`;
  return shift(today, -(HISTORY_DAYS - 1));
}

export const PERIODS = ["week", "month", "year"];

/** Totals for one student over a period. */
export function summarise(days, from, today = istDay()) {
  const totals = emptyDay();
  let points = 0;
  let activeDays = 0;
  for (const [day, counts] of days || []) {
    if (day < from || day > today) continue;
    for (const key of Object.keys(totals)) totals[key] += counts[key];
    points += pointsFor(counts);
    if (actionsFor(counts)) activeDays += 1;
  }
  return { points, activeDays, totals };
}

/**
 * Ranked rows, best first. Equal points and active days share a place. Students with no points yet
 * are listed after everyone else, without a number, so nobody is shown as "last".
 */
export function rank(rows) {
  const sorted = [...rows].sort((a, b) => b.points - a.points || b.activeDays - a.activeDays || a.name.localeCompare(b.name));
  let place = 0;
  return sorted.map((row, i) => {
    const before = sorted[i - 1];
    if (!before || before.points !== row.points || before.activeDays !== row.activeDays) place = i + 1;
    return { ...row, rank: row.points > 0 ? place : null };
  });
}
