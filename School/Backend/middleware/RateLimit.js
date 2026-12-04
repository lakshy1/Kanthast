import mongoose from "mongoose";

// Fixed-window rate limiter. Counts live in MongoDB (a TTL-cleaned "ratelimits" collection) so every
// serverless instance shares them; without a database connection (unit tests, outages) it counts in
// this process's memory instead, which is only a per-instance brake.
const buckets = new Map();
let indexed;

const sharedStore = () => (mongoose.connection.readyState === 1 ? mongoose.connection.collection("ratelimits") : null);

const hitMemory = (key, windowMs, now) => {
  let bucket = buckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }
  bucket.count += 1;
  // Drop expired buckets now and then so the map cannot grow without bound.
  if (buckets.size > 5000) {
    for (const [k, b] of buckets) if (now > b.resetAt) buckets.delete(k);
  }
  return bucket;
};

// One atomic upsert: start a new window when the old one has ended, otherwise add one.
const hitShared = async (store, key, windowMs, now) => {
  indexed ||= store.createIndex({ resetAt: 1 }, { expireAfterSeconds: 0 }).catch(() => {});
  const at = new Date(now);
  const open = { $gt: ["$resetAt", at] };
  const doc = await store.findOneAndUpdate(
    { _id: key },
    [{ $set: { count: { $cond: [open, { $add: ["$count", 1] }, 1] }, resetAt: { $cond: [open, "$resetAt", new Date(now + windowMs)] } } }],
    { upsert: true, returnDocument: "after" }
  );
  return { count: doc.count, resetAt: doc.resetAt.getTime() };
};

/**
 * `also` adds a second counter next to the per-client one, e.g. per email address, so a school or
 * family sharing one IP address cannot lock each other out while one account still cannot be guessed at.
 */
export const rateLimit = ({ name, windowMs, max, message, also }) => {
  return (req, res, next) => {
    const now = Date.now();
    const checks = [[`${name}:${req.user?.id || req.ip || "unknown"}`, max]];
    const extra = also ? String(also.key(req) || "").slice(0, 200) : "";
    if (extra) checks.push([`${name}:${also.name}:${extra}`, also.max]);

    const finish = (buckets) => {
      const over = buckets.find((b, i) => b.count > checks[i][1]);
      if (!over) return next();
      const retryAfter = Math.max(1, Math.ceil((over.resetAt - now) / 1000));
      res.set("Retry-After", String(retryAfter));
      return res.status(429).json({
        success: false,
        message: message || `Too many requests. Try again in ${retryAfter} seconds.`,
      });
    };

    const store = sharedStore();
    if (!store) return finish(checks.map(([key]) => hitMemory(key, windowMs, now)));
    return Promise.all(checks.map(([key]) => hitShared(store, key, windowMs, now)))
      .catch(() => checks.map(([key]) => hitMemory(key, windowMs, now)))
      .then(finish);
  };
};

const MINUTE = 60_000;
const emailOf = (req) => (typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "");

// Credential guessing. Per address, 10 tries; per IP, a higher cap so a whole class on one Wi-Fi is not locked out.
export const loginLimiter = rateLimit({
  name: "login", windowMs: 15 * MINUTE, max: 60,
  also: { name: "email", max: 10, key: emailOf },
  message: "Too many login attempts. Please wait a few minutes and try again.",
});
// The admin login has its own counter, so students cannot lock the admin out (or the reverse).
export const adminLoginLimiter = rateLimit({
  name: "admin-login", windowMs: 15 * MINUTE, max: 10,
  message: "Too many login attempts. Please wait a few minutes and try again.",
});
// Anything that sends an email (OTP, reset link) or creates an account.
export const emailLimiter = rateLimit({
  name: "email", windowMs: 15 * MINUTE, max: 30,
  also: { name: "email", max: 5, key: emailOf },
  message: "Too many requests. Please wait a few minutes and try again.",
});
export const signupLimiter = rateLimit({ name: "signup", windowMs: 60 * MINUTE, max: 10, message: "Too many sign-up attempts. Please try again later." });
export const resetLimiter = rateLimit({ name: "reset", windowMs: 15 * MINUTE, max: 10, message: "Too many attempts. Please wait a few minutes and try again." });
// Contact form and file uploads.
export const contactLimiter = rateLimit({ name: "contact", windowMs: 60 * MINUTE, max: 5, message: "Too many messages. Please try again later." });
export const uploadLimiter = rateLimit({ name: "upload", windowMs: 10 * MINUTE, max: 20 });
