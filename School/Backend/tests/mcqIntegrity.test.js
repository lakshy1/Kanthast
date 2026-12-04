import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { startSession, submitAnswer, getResult } from "../controllers/Mcq.js";

// Needs a throwaway MongoDB: set TEST_MONGODB_URL (skipped otherwise).
const url = process.env.TEST_MONGODB_URL;
const opts = { skip: url ? false : "TEST_MONGODB_URL not set" };

const call = async (handler, req) => {
  const res = { statusCode: 200, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
  await handler(req, res);
  return res;
};

test("MCQ sessions: ordered single answers, server-held shuffle, exam verdicts withheld, count clamped", opts, async () => {
  await mongoose.connect(url, { dbName: "kanthast_unit_mcq" });
  const user = { _id: new mongoose.Types.ObjectId() };
  const answer = (sessionId, body) => call(submitAnswer, { user, params: { sessionId }, body });

  const odd = await call(startSession, { user, body: { class: "10", subject: "Science", count: -5, mode: "test" } });
  assert.equal(odd.statusCode, 201);
  assert.equal(odd.body.totalQuestions, 1, "a negative count is clamped to 1, never the whole bank");

  const s = await call(startSession, { user, body: { class: "10", subject: "Science", count: 3, mode: "test" } });
  const id = String(s.body.sessionId);
  assert.equal((await answer(id, { questionIndex: 2, chosenShuffledIndex: 0 })).statusCode, 409, "no skipping ahead");
  const first = await answer(id, { questionIndex: 0, chosenShuffledIndex: 0, shuffleSeed: [1, 1, 1, 1] });
  assert.equal(first.statusCode, 200);
  assert.equal(first.body.feedback, undefined, "an exam shows no verdict until it is over");
  assert.equal((await answer(id, { questionIndex: 0, chosenShuffledIndex: 1 })).statusCode, 409, "no second answer");
  const racing = await Promise.all([1, 2, 3, 4].map(() => answer(id, { questionIndex: 1, chosenShuffledIndex: 2 })));
  assert.equal(racing.filter((r) => r.statusCode === 200).length, 1, "parallel answers count once");
  assert.equal((await call(getResult, { user, params: { sessionId: id } })).statusCode, 403, "no answers mid-exam");
  await answer(id, { questionIndex: 2, chosenShuffledIndex: 0 });
  assert.equal((await call(getResult, { user, params: { sessionId: id } })).statusCode, 200);

  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
