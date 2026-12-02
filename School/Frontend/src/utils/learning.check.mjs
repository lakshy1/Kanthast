// Self-check for the study log and dashboard totals. Run: npx vite-node src/utils/learning.check.mjs
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };

const { saveProgress, readStudyLog, dayKey } = await import("./progress.js");
const { summarize, studyWeek, formatStudy } = await import("./learning.js");

for (const t of [0, 5, 5, 10, 400, 405, 100]) saveProgress("v1", t, 600);
assert.equal(readStudyLog()[dayKey()], 15, "counts playback, ignores repeats, seeks and rewinds");

const week = studyWeek(0, new Date(2026, 11, 6), { "2026-11-30": 60, "2026-12-06": 120, "2026-11-29": 999 });
assert.deepEqual(week.map((d) => d.seconds), [60, 0, 0, 0, 0, 0, 120], "Sunday belongs to the week that began on Monday");

const lesson = (videoId, chapterId) => ({ videoId, chapterId, subjectId: "s" });
const s = summarize([{ videos: [lesson("a", 1), lesson("b", 1), lesson("c", 2)] }], { a: true, c: true });
assert.deepEqual([s.percent, s.chaptersDone, s.chapterTotal], [67, 1, 2]);
assert.equal(summarize([], {}).percent, 0);
assert.equal(formatStudy(45000), "12h 30m");
const { DAILY_QUOTES, dayNumber, quoteFor } = await import("../data/dailyQuotes.js");
const monday = dayNumber(new Date(2026, 11, 7, 0, 0));
assert.equal(dayNumber(new Date(2026, 11, 7, 23, 59)), monday, "same quote all day");
assert.notEqual(quoteFor(monday + 1), quoteFor(monday), "a new quote the next day");
assert.equal(quoteFor(monday + DAILY_QUOTES.length), quoteFor(monday), "the list repeats");
assert.ok(quoteFor(-1) && DAILY_QUOTES.every((q) => q.quote && q.author && q.source && q.title && q.note.length && q.action));

// Progress follows the account: the newer side wins, a different student starts clean.
const { mergeServerItems, claimProgressFor, localItems, getLastWatched } = await import("./progress.js");
const { istDay } = await import("./learning.js");
assert.equal(istDay(Date.parse("2026-12-01T19:00:00Z")), "2026-12-02", "India's day starts at 18:30 UTC");
store.clear();
store.set("kanthastSchoolWatched", JSON.stringify({ a: true, b: true }));
store.set("kanthastSchoolProgress", JSON.stringify({ a: { seconds: 50, duration: 100, updatedAt: 10 } }));
mergeServerItems([
  { videoId: "a", seconds: 80, duration: 100, watched: false, updatedAt: 20, meta: { title: "A", module: "Math" } },
  { videoId: "b", seconds: 0, duration: 0, watched: true, updatedAt: 0, meta: {} },
  { videoId: "c", seconds: 9, duration: 90, watched: true, updatedAt: 5, meta: {} },
]);
assert.deepEqual(JSON.parse(store.get("kanthastSchoolWatched")), { b: true, c: true }, "server unmarked a; b and c stay watched");
assert.equal(JSON.parse(store.get("kanthastSchoolProgress")).a.seconds, 80, "newer position wins");
assert.equal(getLastWatched().title, "A", "continue-watching is rebuilt from the server");
mergeServerItems([{ videoId: "a", seconds: 5, duration: 100, watched: false, updatedAt: 1, meta: {} }]);
assert.equal(JSON.parse(store.get("kanthastSchoolProgress")).a.seconds, 80, "an older server row never overwrites");
assert.deepEqual(localItems().map((i) => i.videoId).sort(), ["a", "b", "c"]);
claimProgressFor("u1"); claimProgressFor("u1");
assert.ok(store.has("kanthastSchoolWatched"), "same student keeps their copy");
claimProgressFor("u2");
assert.ok(!store.has("kanthastSchoolWatched") && !store.has("kanthastSchoolProgress"), "a new student starts clean");
console.log("learning checks passed");
