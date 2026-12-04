// node src/utils/vivaFlow.check.mjs
import assert from "node:assert/strict";
import { runViva } from "./vivaFlow.js";

const l = (text) => ({ text, key: text });
const script = { greeting: l("Hi."), questions: [[l("First question."), l("Q1?")], [l("Last one."), l("Q2?")]], fillers: [l("Hmm.")], nudge: l("Take your time."), missed: l("Sorry?") };

/** Runs a session where the student does `moves` in order and the server answers with `replies`. */
async function play(moves, replies, { slow = 0 } = {}) {
  const log = [];
  const sent = [];
  const outcome = await runViva({
    script,
    count: 2,
    filler: 20,
    alive: () => true,
    say: async (lines) => { log.push(`say:${lines.map((x) => x.text).join(" ")}`); },
    listen: async () => moves.shift() ?? null,
    submit: async (index, heard, attempt) => {
      sent.push([index, heard.text, attempt]);
      if (slow) await new Promise((done) => setTimeout(done, slow));
      const reply = replies.shift();
      if (reply instanceof Error) throw reply;
      return reply;
    },
    ui: { elena: () => {}, student: (t) => log.push(`student:${t}`), phase: () => {}, question: (i) => log.push(`question:${i}`), hold: async (why) => { log.push(`hold:${why}`); } },
  });
  return { outcome, log, sent };
}
const marked = (score, extra = {}) => ({ intent: "answer", transcript: "my answer", say: [l(`Score ${score}.`)], evaluation: { score }, ...extra });

// A straight session: ask, answer, feedback, next, close. No filler when the reply is quick.
let run = await play([{ text: "a" }, { text: "b" }], [marked(80), marked(60, { closing: [l("Well done.")] })]);
assert.equal(run.outcome, "done");
assert.deepEqual(run.log.filter((x) => x.startsWith("say")), ["say:Hi.", "say:First question. Q1?", "say:Score 80.", "say:Last one. Q2?", "say:Score 60.", "say:Well done."]);

// Asking to hear it again repeats the question and does not move on; the button does the same without the server.
run = await play([{ command: "repeat" }, { text: "again please" }, { text: "a" }, { text: "b" }], [{ intent: "repeat", say: [l("Sure.")] }, marked(70), marked(70)]);
// asked again, it comes without "First question."
assert.equal(run.log.filter((x) => x === "say:First question. Q1?").length, 1);
assert.equal(run.log.filter((x) => x === "say:Q1?").length, 2);
assert.deepEqual(run.sent.map((s) => s[0]), [0, 0, 1]);

// Silence: one nudge, then wait for the student rather than nagging.
run = await play([{ silent: true }, { silent: true }, { text: "a" }, { text: "b" }], [marked(50), marked(50)]);
assert.ok(run.log.includes("say:Take your time.") && run.log.includes("hold:quiet"));

// Not heard: ask again on the same question, with the attempt counted. A hint keeps the question open too.
run = await play([{ text: "mm" }, { text: "hint?" }, { text: "a" }, { text: "b" }],
  [Object.assign(new Error("unclear"), { code: "voice_unclear" }), { intent: "clarify", say: [l("Think of light.")] }, marked(90), marked(90)]);
assert.ok(run.log.includes("say:Sorry?"));
assert.deepEqual(run.sent.map((s) => [s[0], s[2]]), [[0, 0], [0, 1], [0, 2], [1, 0]]);

// A slow reply is covered by a short filler.
run = await play([{ text: "a" }, { text: "b" }], [marked(80), marked(80)], { slow: 60 });
assert.ok(run.log.includes("say:Hmm."));

// "Skip" counts as not knowing; "stop" and a cancelled microphone both end the session.
run = await play([{ command: "skip" }, { text: "stop" }], [marked(0), { intent: "stop", say: [l("Bye.")] }]);
assert.equal(run.sent[0][1], "I don't know");
assert.equal(run.outcome, "stopped");
assert.equal((await play([], [])).outcome, "stopped");

console.log("viva flow ok");
