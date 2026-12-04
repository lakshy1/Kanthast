import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { rateLimit } from "../middleware/RateLimit.js";
import { checkOtp, MAX_OTP_ATTEMPTS } from "../utils/otp.js";
import OTP from "../models/OTP.js";

// Needs a throwaway MongoDB: set TEST_MONGODB_URL (skipped otherwise, like a plain `npm test` on a laptop without one).
const url = process.env.TEST_MONGODB_URL;
const opts = { skip: url ? false : "TEST_MONGODB_URL not set" };

const makeRes = () => {
  const res = { statusCode: 200, headers: {} };
  res.status = (c) => ((res.statusCode = c), res);
  res.json = (b) => ((res.body = b), res);
  res.set = (k, v) => ((res.headers[k] = v), res);
  return res;
};

test("shared limiter: counts survive across 'instances' and per-email counter blocks one address only", opts, async () => {
  await mongoose.connect(url, { dbName: "kanthast_unit_limit" });
  await mongoose.connection.collection("ratelimits").deleteMany({});
  const limiter = rateLimit({ name: "u", windowMs: 60_000, max: 50, also: { name: "email", max: 2, key: (r) => r.body.email } });
  const hit = (ip, email) => new Promise((resolve) => {
    const res = makeRes();
    const t = setInterval(() => res.statusCode === 429 && (clearInterval(t), resolve(429)), 2);
    limiter({ ip, body: { email } }, res, () => (clearInterval(t), resolve(200)));
  });
  assert.deepEqual([await hit("1.1.1.1", "a@x.in"), await hit("2.2.2.2", "a@x.in"), await hit("3.3.3.3", "a@x.in")], [200, 200, 429]);
  assert.equal(await hit("1.1.1.1", "b@x.in"), 200, "another address on the same IP is not locked out");
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test("checkOtp: right code passes, wrong guesses are capped at 5 even for the right code afterwards", opts, async () => {
  await mongoose.connect(url, { dbName: "kanthast_unit_otp" });
  await OTP.collection.insertOne({ email: "o@x.in", otp: "123456", attempts: 0, createdAt: new Date() });
  assert.equal(await checkOtp("o@x.in", "123456"), true);
  await OTP.collection.deleteMany({});
  await OTP.collection.insertOne({ email: "o@x.in", otp: "123456", attempts: 0, createdAt: new Date() });
  const wrong = await Promise.all(Array.from({ length: 20 }, (_, i) => checkOtp("o@x.in", String(100000 + i))));
  assert.equal(wrong.some(Boolean), false);
  assert.equal((await OTP.collection.findOne({ email: "o@x.in" })).attempts, MAX_OTP_ATTEMPTS, "parallel guesses cannot exceed the cap");
  assert.equal(await checkOtp("o@x.in", "123456"), false, "the right code is refused once attempts are used up");
  assert.equal(await checkOtp("o@x.in", { $ne: null }), false);
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
