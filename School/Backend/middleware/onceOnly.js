// A request sent twice (a network retry, a double tap) with the same `attemptId` gets the first one's answer
// instead of being worked, and charged, again.
// shortcut: remembered in this server copy's memory for two minutes; move to the database if the API runs as several copies.
const recent = new Map();

export function onceOnly(req, res, next) {
  const attempt = typeof req.body?.attemptId === "string" ? req.body.attemptId.slice(0, 64) : "";
  if (!attempt || !req.user?._id) { next(); return; }
  const key = `${req.user._id}:${req.originalUrl}:${attempt}`;
  const first = recent.get(key);
  if (first) {
    first.then(({ status, body }) => res.status(status).json(body));
    return;
  }
  let deliver;
  recent.set(key, new Promise((done) => { deliver = done; }));
  setTimeout(() => recent.delete(key), 120_000).unref?.();
  const send = res.json.bind(res);
  res.json = (body) => { deliver({ status: res.statusCode, body }); return send(body); };
  // if the first ended some other way, a repeat is told to try again rather than wait forever
  res.on("close", () => deliver({ status: 503, body: { success: false, message: "That did not finish. Please try again." } }));
  next();
}
