// The MCQ practice bank lives in data/mcq/class-<n>/<subject-slug>[.board].json. Two commands:
//   node scripts/mcq-bank.mjs check [file...]   every question sits in a real chapter, has 4 options, one answer, an explanation
//   node scripts/mcq-bank.mjs board <class>     rebuild <slug>.board.json from the MCQs in the Frontend's board-question bank
// The curriculum (chapter numbers and titles) is read from the Frontend, so both apps name chapters the same way.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const BANK = path.join(here, "../data/mcq");
const FRONT = path.join(here, "../../Frontend");
const slug = (subject) => String(subject).toLowerCase().replace(/\s+/g, "-");

function curriculum() {
  const src = fs.readFileSync(path.join(FRONT, "src/utils/schoolCatalogData.js"), "utf8");
  const start = src.indexOf("const SCHOOL_CURRICULUM = {");
  return new Function(src.slice(start, src.indexOf("\n};", start) + 3).replace("const SCHOOL_CURRICULUM =", "return"))();
}

export function check(file, data, CURRICULUM = curriculum()) {
  const problems = [];
  const say = (where, what) => problems.push(`${path.relative(BANK, file)} ${where}: ${what}`);
  const subject = (CURRICULUM[data.class] || []).find((s) => s.name === data.subject);
  if (!subject) return [`${path.relative(BANK, file)}: unknown class/subject ${data.class}/${data.subject}`];
  const stems = new Set();
  for (const q of data.questions || []) {
    const at = q.id || "(no id)";
    if (!q.id) say(at, "id missing");
    if (subject.chapters[q.chapterNo - 1] !== q.chapterTitle) say(at, `chapter ${q.chapterNo} must be titled "${subject.chapters[q.chapterNo - 1]}"`);
    const stem = String(q.stem || "").trim();
    if (!stem || stem.length > 2000) say(at, "stem missing or too long");
    if (stems.has(stem.toLowerCase())) say(at, "same stem as another question");
    stems.add(stem.toLowerCase());
    if (!Array.isArray(q.options) || q.options.length !== 4 || q.options.some((o) => !String(o?.text || "").trim())) say(at, "needs 4 options with text");
    else if (new Set(q.options.map((o) => o.text.trim().toLowerCase())).size !== 4) say(at, "options must differ");
    if (![0, 1, 2, 3].includes(q.correctIndex)) say(at, "correctIndex must be 0-3");
    if (!String(q.explanation || "").trim()) say(at, "explanation missing");
    if (![1, 2, 3].includes(q.difficulty)) say(at, "difficulty must be 1, 2 or 3");
    // option letters belong to the paper, not the option: the app shuffles options
    if (q.options?.every((o, i) => o.text.match(/^\(?([a-dA-D])[).]/)?.[1].toLowerCase() === "abcd"[i])) say(at, "drop the (a)/(b) letters from option text");
    if (/\s[1-6] \((i|a)\)|Answer Questions|[¢¤§]/.test(stem)) say(at, "paper residue in the stem");
  }
  return problems;
}

// Board-bank MCQs become practice MCQs: options lose their letters, the answer's letter becomes correctIndex,
// the rest of the answer becomes the explanation, and the newest paper becomes a tag.
const LETTER = { a: 0, b: 1, c: 2, d: 3, क: 0, ख: 1, ग: 2, घ: 3 };
const PAPER = { pyq: "CBSE Board", compartment: "CBSE Compartment", sqp: "CBSE Sample Paper", apq: "CBSE Practice Paper", exemplar: "NCERT Exemplar", ncert: "NCERT", cfq: "CBSE Competency" };
export function fromBoard(bank) {
  const sources = new Map(bank.sources.map((s) => [s.id, s]));
  const out = [];
  for (const chapter of bank.chapters) {
    for (const q of chapter.questions) {
      if (!q.options || q.options.length !== 4) continue;
      const [first, ...rest] = q.answer.trim().split("\n");
      const letter = first.match(/^\(?\s*([a-dA-Dकखगघ])\s*[).]/)?.[1]?.toLowerCase();
      if (letter === undefined) continue;
      const options = q.options.map((o) => ({ text: o.replace(/^\(?\s*[a-dA-Dकखगघ]\s*[).]\s*/, "").trim(), distractorNote: "" }));
      if (new Set(options.map((o) => o.text.toLowerCase())).size !== 4) continue;
      const latest = q.sources.map((id) => sources.get(id)).filter(Boolean).sort((a, b) => b.year - a.year)[0];
      out.push({
        id: `${q.id}-mcq`,
        chapterNo: chapter.no,
        chapterTitle: chapter.title,
        stem: q.q,
        options,
        correctIndex: LETTER[letter],
        explanation: rest.join("\n").trim() || first.replace(/^\(?\s*[a-dA-Dकखगघ]\s*[).]\s*/, ""),
        keyConcept: "",
        difficulty: 2,
        tags: ["board", latest ? `${PAPER[latest.kind]} ${latest.year}` : "CBSE"],
      });
    }
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, ...args] = process.argv.slice(2);
  if (command === "board") {
    const cls = args[0];
    const dir = path.join(FRONT, `src/data/qna/class-${cls}`);
    fs.mkdirSync(path.join(BANK, `class-${cls}`), { recursive: true });
    for (const name of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) {
      const bank = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"));
      const questions = fromBoard(bank);
      const file = path.join(BANK, `class-${cls}`, name.replace(/\.json$/, ".board.json"));
      fs.writeFileSync(file, `${JSON.stringify({ class: bank.class, subject: bank.subject, questions }, null, 1)}\n`);
      console.log(`${path.relative(BANK, file)}: ${questions.length} MCQs`);
    }
  } else if (command === "check") {
    const files = args.length ? args.map((f) => path.resolve(f)) : fs.readdirSync(BANK, { recursive: true }).filter((f) => f.endsWith(".json")).map((f) => path.join(BANK, f));
    const C = curriculum();
    const problems = files.flatMap((file) => check(file, JSON.parse(fs.readFileSync(file, "utf8")), C));
    for (const file of files) {
      const data = JSON.parse(fs.readFileSync(file, "utf8"));
      const per = {};
      for (const q of data.questions) per[q.chapterNo] = (per[q.chapterNo] || 0) + 1;
      console.log(`${path.relative(BANK, file)}: ${data.questions.length} MCQs ·`, Object.entries(per).map(([n, c]) => `${n}:${c}`).join(" "));
    }
    if (problems.length) { console.error(problems.slice(0, 60).join("\n")); console.error(`${problems.length} problems`); process.exit(1); }
    console.log("ok");
  } else {
    console.log("usage: node scripts/mcq-bank.mjs check [file...] | board <class>");
  }
}
