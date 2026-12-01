import test from "node:test";
import assert from "node:assert/strict";
import { POINTS, addHour, periodStart, pointsFor, rank, streaks, summarise } from "../services/activity.js";

const day = (counts) => ({ lessons: 0, questions: 0, correct: 0, cards: 0, voice: 0, answers: 0, accepted: 0, seconds: 0, ...counts });

test("points stop at the daily cap, and unanswered or wrong questions earn nothing", () => {
  assert.equal(pointsFor(day({ lessons: 2, correct: 3, questions: 9 })), 2 * 10 + 3 * 2);
  assert.equal(pointsFor(day({ cards: 5000 })), POINTS.cards.cap);
});

test("a streak survives until the end of the next day and breaks after a gap", () => {
  const days = ["2026-11-27", "2026-11-28", "2026-11-29", "2026-12-01"];
  assert.deepEqual(streaks(days, "2026-12-01"), { current: 1, longest: 3 });
  assert.deepEqual(streaks(days.slice(0, 3), "2026-11-30"), { current: 3, longest: 3 });
  assert.deepEqual(streaks(days.slice(0, 3), "2026-12-01"), { current: 0, longest: 3 });
  assert.deepEqual(streaks([], "2026-12-01"), { current: 0, longest: 0 });
});

test("weeks start on Monday, months on the 1st", () => {
  assert.equal(periodStart("week", "2026-12-06"), "2026-11-30", "Sunday belongs to the week before");
  assert.equal(periodStart("week", "2026-11-30"), "2026-11-30");
  assert.equal(periodStart("month", "2026-12-18"), "2026-12-01");
  assert.equal(periodStart("year", "2026-12-01"), "2025-12-02");
});

test("a period counts only its own days", () => {
  const days = new Map([["2026-11-29", day({ lessons: 1 })], ["2026-11-30", day({ lessons: 2 })], ["2026-12-01", day({ cards: 3 })]]);
  const week = summarise(days, "2026-11-30", "2026-12-01");
  assert.equal(week.points, 23);
  assert.equal(week.activeDays, 2);
});

test("ties share a place and nobody with zero points gets a number", () => {
  const rows = rank([
    { name: "C", points: 0, activeDays: 0 }, { name: "B", points: 40, activeDays: 2 },
    { name: "A", points: 40, activeDays: 2 }, { name: "D", points: 10, activeDays: 1 },
  ]);
  assert.deepEqual(rows.map((r) => [r.name, r.rank]), [["A", 1], ["B", 1], ["D", 3], ["C", null]]);
});

test("study hours are counted in India time, Monday first", () => {
  const hours = Array.from({ length: 7 }, () => Array(24).fill(0));
  addHour(hours, "2026-11-29T20:00:00Z"); // Monday 01:30 in India
  assert.equal(hours[0][1], 1);
});
