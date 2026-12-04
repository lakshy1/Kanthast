// Run with: node --test src/utils/vivaFlow.test.js
import test from "node:test";
import assert from "node:assert/strict";
import { runViva } from "./vivaFlow.js";

const line = (text) => ({ text, key: text });
const script = { greeting: line("Hi."), questions: [[line("Q1?")]], fillers: [line("Let me think.")], nudge: line("Take your time."), missed: line("Again?") };

test("a slow mark: Elena's reply is voiced during the filler, and the filler is not cut", async () => {
  const events = [];
  const say = (lines) => { events.push(`say:${lines.map((l) => l.text).join(" ")}`); return new Promise((done) => setTimeout(done, 30)); };
  const outcome = await runViva({
    script, count: 1, filler: 5, alive: () => true,
    say,
    listen: async () => ({ text: "Water", mode: "text" }),
    submit: () => new Promise((done) => setTimeout(() => done({ intent: "answer", say: [line("Good.")], evaluation: { score: 80 } }), 15)),
    prepare: (lines) => events.push(`prepare:${lines[0].text}`),
    ui: { elena: () => {}, student: (t) => events.push(`student:${t}`), phase: () => {}, question: () => {}, hold: async () => {} },
  });
  assert.equal(outcome, "done");
  assert.deepEqual(events, ["say:Hi.", "say:Q1?", "say:Let me think.", "prepare:Good.", "student:Water", "say:Good."]);
});

test("the explainer talks until Elena is done; a mumble is asked again, not counted", async () => {
  const { runExplain } = await import("./vivaFlow.js");
  const events = [];
  const replies = [
    { intent: "unclear", say: [line("Say again?")] },
    { intent: "talk", transcript: "It bends", say: [line("Yes, it bends.")], board: { title: "Refraction", lines: ["Light bends"] }, chips: ["Why?"] },
    { intent: "talk", transcript: "Got it", say: [line("Great recap.")], board: null, chips: [], done: true },
  ];
  const outcome = await runExplain({
    script: { opening: [line("Hi Asha, straws look bent.")], board: null, chips: ["Tell me more"], fillers: [line("Hmm.")], nudge: line("Take your time."), missed: line("Sorry?") },
    say: async (lines) => events.push(`say:${lines.map((l) => l.text).join(" ")}`),
    listen: async () => ({ text: "answer", mode: "text" }),
    submit: async () => replies.shift(),
    alive: () => true,
    ui: { elena: () => {}, student: (t) => events.push(`student:${t}`), phase: () => {}, show: (v) => events.push(`show:${v.board?.title || "-"}:${v.chips.join("|")}`), hold: async () => {} },
  });
  assert.equal(outcome, "done");
  assert.deepEqual(events, ["show:-:Tell me more", "say:Hi Asha, straws look bent.", "say:Say again?", "student:It bends", "show:Refraction:Why?", "say:Yes, it bends.", "student:Got it", "show:Refraction:", "say:Great recap."]);
});

test("the explainer: when Elena loses her thread she says so and listens again, instead of pausing the talk", async () => {
  const { runExplain } = await import("./vivaFlow.js");
  const events = [];
  const replies = [
    Object.assign(new Error("Elena lost her train of thought."), { code: "explain_busy" }),
    { intent: "talk", transcript: "Okay", say: [line("Here is a recap.")], board: null, chips: [], done: true },
  ];
  const outcome = await runExplain({
    script: { opening: [line("Hi.")], board: null, chips: [], fillers: [line("Hmm.")], nudge: line("Take your time."), missed: line("Sorry?"), busy: line("I lost my thread.") },
    say: async (lines) => events.push(`say:${lines.map((l) => l.text).join(" ")}`),
    listen: async () => ({ text: "answer", mode: "text" }),
    submit: async () => { const next = replies.shift(); if (next instanceof Error) throw next; return next; },
    alive: () => true,
    ui: { elena: () => {}, student: () => {}, phase: () => {}, show: () => {}, hold: async () => events.push("hold") },
  });
  assert.equal(outcome, "done");
  assert.deepEqual(events, ["say:Hi.", "say:I lost my thread.", "say:Here is a recap."]);
});
