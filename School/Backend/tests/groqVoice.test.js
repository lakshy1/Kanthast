import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { duration, groqCanSpeak, groqHear, groqSpeak, heardText, resetGroqRests } from "../services/groqVoice.js";

// A local stand-in for Groq; nothing leaves this machine.
const seen = [];
let answerWith = () => ({});
const stub = http.createServer((req, res) => {
  const chunks = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", () => {
    const raw = Buffer.concat(chunks);
    const key = String(req.headers.authorization || "").replace("Bearer ", "");
    seen.push({ url: req.url, key, body: req.headers["content-type"]?.includes("json") ? JSON.parse(raw) : raw.toString("latin1") });
    const { status = 200, headers = {}, body = "" } = answerWith(req.url, key);
    res.writeHead(status, headers);
    res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
  });
});

before(async () => {
  await new Promise((done) => stub.listen(0, "127.0.0.1", done));
  Object.assign(process.env, { GROQ_BASE_URL: `http://127.0.0.1:${stub.address().port}`, GROQ_API_KEYS: "key-a, key-b", GROQ_TTS_VOICE: "", GROQ_TTS_MODEL: "" });
});
beforeEach(() => { seen.length = 0; resetGroqRests(); });
after(() => stub.close());

const wav = Buffer.from("RIFF0000WAVEfmt ");

test("Groq's reset times are read as milliseconds", () => {
  assert.equal(duration("14m24s"), 864000);
  assert.equal(duration("2.2s"), 2200);
  assert.equal(duration("350ms"), 350);
  assert.equal(duration("7"), 7000);
  assert.equal(duration(""), 0);
});

test("one voice and model on every key; a key at its limit rests and the next one speaks", async () => {
  answerWith = (url, key) => (key === "key-a"
    ? { status: 429, headers: { "content-type": "application/json", "retry-after": "30" }, body: { error: { message: "Rate limit reached" } } }
    : { status: 200, headers: { "content-type": "audio/wav" }, body: wav });
  assert.deepEqual(await groqSpeak("Hello Asha."), wav);
  assert.deepEqual(seen.map((s) => s.key), ["key-a", "key-b"]);
  assert.deepEqual(seen[1].body, { model: "canopylabs/orpheus-v1-english", voice: "diana", input: "Hello Asha.", response_format: "wav" });
  await groqSpeak("Again.");
  assert.deepEqual(seen.map((s) => s.key), ["key-a", "key-b", "key-b"], "the resting key is not asked again");
});

test("when both keys are at a per-minute limit, the line waits for the first one back instead of failing", async () => {
  let refused = 0;
  answerWith = () => (refused++ < 2
    ? { status: 429, headers: { "content-type": "application/json", "retry-after": "1" }, body: { error: { message: "Rate limit reached for tokens per minute" } } }
    : { status: 200, headers: { "content-type": "audio/wav" }, body: wav });
  const started = Date.now();
  assert.deepEqual(await groqSpeak("Hello."), wav);
  assert.ok(Date.now() - started >= 900, "it waited out the limit");
  assert.deepEqual(seen.map((s) => s.key), ["key-a", "key-b", "key-a"]);
});

test("when every key has used its day's lines, the error says so, and a new session will not start with Elena's voice", async () => {
  answerWith = () => ({ status: 429, headers: { "content-type": "application/json", "x-ratelimit-remaining-requests": "0", "x-ratelimit-reset-requests": "14m24s" }, body: { error: { message: "Rate limit reached for requests per day" } } });
  await assert.rejects(groqSpeak("Hello."), (error) => error.code === "voice_limit");
  assert.equal(groqCanSpeak(), false);
  resetGroqRests();
  assert.equal(groqCanSpeak(), true);
});

test("keys whose day is used up rest for the time Groq's message gives, and the next key speaks every following line", async () => {
  process.env.GROQ_API_KEYS = "k1, k2, k3, k4, k5";
  answerWith = (url, key) => (["k1", "k2", "k3"].includes(key)
    ? { status: 429, headers: { "content-type": "application/json" }, body: { error: { message: "Rate limit reached on tokens per day (TPD): Limit 3600, Used 3578, Requested 93. Please try again in 28m23.9999s." } } }
    : { status: 200, headers: { "content-type": "audio/wav" }, body: wav });
  try {
    assert.deepEqual(await groqSpeak("One."), wav);
    await groqSpeak("Two.");
    assert.deepEqual(seen.map((s) => s.key), ["k1", "k2", "k3", "k4", "k4"], "used-up keys are not asked again");
    const realNow = Date.now;
    Date.now = () => realNow() + 60_000; // a minute on, they still rest (Groq said 28 minutes)
    try { await groqSpeak("Three."); } finally { Date.now = realNow; }
    assert.equal(seen.at(-1).key, "k4");
    assert.equal(seen.length, 6);
    assert.equal(groqCanSpeak(), true);
  } finally {
    process.env.GROQ_API_KEYS = "key-a, key-b";
  }
});

test("a key whose account has not accepted the voice model's terms rests, and the next key speaks", async () => {
  answerWith = (url, key) => (key === "key-a"
    ? { status: 400, headers: { "content-type": "application/json" }, body: { error: { message: "The model `canopylabs/orpheus-v1-english` requires terms acceptance." } } }
    : { status: 200, headers: { "content-type": "audio/wav" }, body: wav });
  assert.deepEqual(await groqSpeak("Hello."), wav);
  await groqSpeak("Again.");
  assert.deepEqual(seen.map((s) => s.key), ["key-a", "key-b", "key-b"]);
});

test("a bad request is not retried on the other key, and a line over 200 characters is refused before sending", async () => {
  answerWith = () => ({ status: 400, headers: { "content-type": "application/json" }, body: { error: { message: "bad input" } } });
  await assert.rejects(groqSpeak("Hello."), /bad input/);
  assert.equal(seen.length, 1);
  await assert.rejects(groqSpeak("x".repeat(201)), /200 characters/);
  assert.equal(seen.length, 1);
});

test("Whisper gets the recording in English with the question as a hint; words made up from silence are dropped", async () => {
  answerWith = () => ({ status: 200, headers: { "content-type": "application/json" }, body: { text: " Two tangents.", segments: [{ text: " Two tangents.", no_speech_prob: 0.01, avg_logprob: -0.2 }] } });
  assert.equal(await groqHear(Buffer.from("RIFFaudio").toString("base64"), "How many tangents?"), "Two tangents.");
  assert.match(seen[0].url, /\/audio\/transcriptions$/);
  for (const field of ["whisper-large-v3-turbo", "verbose_json", "How many tangents?", 'name="language"']) assert.ok(seen[0].body.includes(field), field);
  assert.equal(heardText({ text: "Thank you.", segments: [{ text: "Thank you.", no_speech_prob: 0.7, avg_logprob: -0.5 }] }), "", "Whisper's stock words for a quiet clip");
  assert.equal(heardText({ segments: [{ text: "noise", no_speech_prob: 0.9, avg_logprob: -1.4 }, { text: "real words", no_speech_prob: 0.05, avg_logprob: -0.3 }] }), "real words");
  assert.equal(heardText({ segments: [{ text: "Thank you.", no_speech_prob: 0.02, avg_logprob: -0.2 }] }), "Thank you.", "a student who really says it is heard");
  assert.equal(heardText({ segments: [{ text: "Two tangents.", no_speech_prob: 0.02, avg_logprob: -0.2, compression_ratio: 1.1 }, { text: "the the the the the the", no_speech_prob: 0.1, avg_logprob: -0.4, compression_ratio: 3.2 }] }), "Two tangents.", "a looping segment is made up");
});
