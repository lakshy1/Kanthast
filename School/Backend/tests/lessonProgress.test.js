import test, { mock } from "node:test";
import assert from "node:assert/strict";
import LessonProgress from "../models/LessonProgress.js";
import { cleanItem, syncProgress } from "../controllers/LessonProgress.js";

test("a bad lecture id is dropped; numbers, meta and a future clock are made safe", () => {
  assert.equal(cleanItem({ videoId: "../x" }), null);
  assert.equal(cleanItem({}), null);
  const item = cleanItem({ videoId: "v-1", seconds: -5, duration: "9", watched: "yes", meta: { title: "T", evil: "x", module: 5 }, updatedAt: 9e15 }, 1000);
  assert.deepEqual({ ...item, updatedAt: item.updatedAt.getTime() }, { videoId: "v-1", seconds: 0, duration: 0, watched: false, meta: { title: "T" }, updatedAt: 1000 });
});

test("sync writes only the student's own rows and returns every lecture", async () => {
  let ops;
  mock.method(LessonProgress, "bulkWrite", async (o) => { ops = o; });
  mock.method(LessonProgress, "find", () => ({ limit: () => ({ lean: async () => [{ videoId: "a", seconds: 30, duration: 60, watched: false, meta: { title: "A" }, updatedAt: new Date(5) }] }) }));
  let body;
  await syncProgress({ user: { _id: "u1" }, body: { items: [{ videoId: "a", seconds: 30, duration: 60, updatedAt: 5 }, { videoId: "bad id" }] } }, { status() { return this; }, json(b) { body = b; } });
  assert.equal(ops.length, 2, "one conditional update and one insert for the one valid row");
  assert.ok(ops.every((o) => o.updateOne.filter.user === "u1"));
  assert.deepEqual(body.items, [{ videoId: "a", seconds: 30, duration: 60, watched: false, meta: { title: "A" }, updatedAt: 5 }]);
  mock.restoreAll();
});
