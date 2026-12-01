// Run: npx vite-node src/utils/insights.check.mjs
import assert from "node:assert/strict";
import { weekInsights } from "./insights.js";

const rules = { lessons: { points: 10, cap: 10, label: "Lessons" }, cards: { points: 1, cap: 50, label: "Cards" } };
const day = (date, extra) => ({ date, lessons: 0, correct: 0, questions: 0, cards: 0, points: 0, ...extra });
const week = weekInsights({
  today: "2026-12-01",
  pointRules: rules,
  days: [
    day("2026-11-23", { points: 20 }), // last Monday: counted against this week
    day("2026-11-27", { points: 500 }), // later last week than today is this week: not compared
    day("2026-11-30", { lessons: 1, cards: 60, points: 60 }),
    day("2026-12-01", { questions: 4, correct: 3, points: 6 }),
  ],
});
assert.equal(week.points, 66);
assert.equal(week.change, 46);
assert.equal(week.accuracy, 75);
assert.deepEqual(week.parts.map((p) => p.points), [10, 50], "daily caps apply to the breakdown");
assert.equal(weekInsights(undefined).points, 0);
console.log("insight checks passed");
