// The MCQ bank in data/mcq must stay valid: every file passes the checker, and the server turns it into
// documents the McqQuestion model accepts.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { BANK, check, fromBoard } from "../scripts/mcq-bank.mjs";
import { CLASS_10_MCQ_QUESTIONS } from "../data/class10McqSeed.js";

const files = fs.readdirSync(BANK, { recursive: true }).filter((f) => f.endsWith(".json")).map((f) => path.join(BANK, f));

test("every MCQ bank file passes the checker", () => {
  assert.ok(files.length > 0);
  const problems = files.flatMap((file) => check(file, JSON.parse(fs.readFileSync(file, "utf8"))));
  assert.deepEqual(problems, []);
});

test("the old Class X seed uses the curriculum's chapter titles", () => {
  const problems = check("seed.json", { class: "10", subject: "Science", questions: [] });
  assert.deepEqual(problems, []);
  for (const q of CLASS_10_MCQ_QUESTIONS) assert.doesNotMatch(q.chapterTitle, /^(History|Geography|Political Science|Economics): /);
});

test("a board MCQ becomes a practice MCQ with the right answer and no option letters", () => {
  const [q] = fromBoard({
    sources: [{ id: "p", kind: "pyq", year: 2025 }],
    chapters: [{ no: 1, title: "T", questions: [{ id: "x", q: "Stem?", options: ["(a) one", "(b) two", "(c) three", "(d) four"], answer: "(c) three\nBecause.", sources: ["p"] }] }],
  });
  assert.equal(q.correctIndex, 2);
  assert.deepEqual(q.options.map((o) => o.text), ["one", "two", "three", "four"]);
  assert.equal(q.explanation, "Because.");
  assert.deepEqual(q.tags, ["board", "CBSE Board 2025"]);
});
