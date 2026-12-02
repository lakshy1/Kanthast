import test, { mock } from "node:test";
import assert from "node:assert/strict";
import Doubt from "../models/Doubt.js";
import DoubtReply from "../models/DoubtReply.js";
import PlaybackLog from "../models/PlaybackLog.js";
import PlaybackStream from "../models/PlaybackStream.js";
import Profile from "../models/Profile.js";
import SupportQuery from "../models/SupportQuery.js";
import User from "../models/User.js";
import UserSession from "../models/UserSession.js";
import VideoGeneration from "../models/VideoGeneration.js";
import LessonProgress from "../models/LessonProgress.js";
import { deleteAccountData } from "../services/accountDeletion.js";
import { nameAllowed } from "../services/nameCheck.js";

test("deleting an account empties the student's posts, keeps viewing records and removes the user last", async () => {
  const calls = [];
  const record = (model, op, result = {}) =>
    mock.method(model, op, async (...args) => { calls.push({ name: `${model.modelName}.${op}`, args }); return result; });
  mock.method(DoubtReply, "find", () => ({ select: () => ({ lean: async () => [{ _id: "r1", doubt: "d9" }] }) }));
  record(DoubtReply, "updateOne", { modifiedCount: 1 });
  record(DoubtReply, "updateMany");
  record(Doubt, "updateOne");
  record(Doubt, "updateMany");
  record(Profile, "findByIdAndDelete");
  for (const model of [UserSession, PlaybackStream, SupportQuery, VideoGeneration, LessonProgress]) record(model, "deleteMany");
  record(User, "findByIdAndDelete");
  const logs = record(PlaybackLog, "deleteMany");

  await deleteAccountData({ _id: "u1", additionalDetails: "p1" });

  const posts = calls.find((c) => c.name === "Doubt.updateMany" && c.args[0].author === "u1");
  assert.equal(posts.args[1].$set.title, "[deleted]");
  assert.equal(posts.args[1].$set.body, "");
  assert.equal(calls.find((c) => c.name === "DoubtReply.updateMany").args[1].$set.body, "[deleted]");
  assert.deepEqual(calls.find((c) => c.name === "Doubt.updateOne").args[1], { $inc: { replyCount: -1 } });
  assert.equal(calls.at(-1).name, "User.findByIdAndDelete");
  assert.equal(logs.mock.callCount(), 0);
  mock.restoreAll();
});

test("viewing records expire after a year", () => {
  const expiring = PlaybackLog.schema.indexes().find(([, options]) => options.expireAfterSeconds);
  assert.deepEqual(expiring[0], { createdAt: 1 });
  assert.equal(expiring[1].expireAfterSeconds, 31_536_000);
});

test("the AI can refuse a first name, and an outage does not block sign-up", async () => {
  const key = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test-key";
  const answer = (blocked) => async () =>
    new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ blocked }) }] } }] }));
  const fetchMock = mock.method(globalThis, "fetch", answer([0]));
  assert.equal(await nameAllowed("Rudeword"), false);
  fetchMock.mock.mockImplementation(answer([]));
  assert.equal(await nameAllowed("Asha"), true);
  mock.method(console, "error", () => {});
  fetchMock.mock.mockImplementation(async () => { throw new Error("down"); });
  assert.equal(await nameAllowed("Asha"), true);
  mock.restoreAll();
  if (key === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = key;
});
