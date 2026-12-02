// Checks the board-question files in src/data/qna: run `node scripts/validate-qna.mjs [file...]`.
// Every question must sit in a real chapter of the app's curriculum, carry its marks, an answer, and the
// official papers it came from. Exits 1 with a list of problems.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "../src/data/qna");
const src = fs.readFileSync(path.join(here, "../src/utils/schoolCatalogData.js"), "utf8");
const start = src.indexOf("const SCHOOL_CURRICULUM = {");
const CURRICULUM = new Function(src.slice(start, src.indexOf("\n};", start) + 3).replace("const SCHOOL_CURRICULUM =", "return"))();

const TYPES = ["mcq", "assertion-reason", "very-short", "short", "long", "case-based", "map", "extract"];
const KINDS = ["pyq", "compartment", "sqp", "apq", "exemplar", "ncert", "cfq"];

export function check(file, data) {
  const problems = [];
  const say = (where, what) => problems.push(`${path.relative(root, file)} ${where}: ${what}`);
  const subject = (CURRICULUM[data.class] || []).find((s) => s.name === data.subject);
  if (!subject) { say("top", `unknown class/subject ${data.class}/${data.subject}`); return problems; }
  const sources = new Map((data.sources || []).map((s) => [s.id, s]));
  for (const s of data.sources || []) {
    if (!KINDS.includes(s.kind)) say(`source ${s.id}`, `kind must be one of ${KINDS}`);
    if (!/^https:\/\//.test(s.url || "")) say(`source ${s.id}`, "needs an https url");
    if (!s.label || !s.year) say(`source ${s.id}`, "needs label and year");
  }
  const ids = new Set();
  for (const chapter of data.chapters || []) {
    const title = subject.chapters[chapter.no - 1];
    if (title !== chapter.title) say(`chapter ${chapter.no}`, `title must be "${title}"`);
    for (const q of chapter.questions || []) {
      const at = `${chapter.no}/${q.id}`;
      if (!q.id || ids.has(q.id)) say(at, "id missing or repeated");
      ids.add(q.id);
      if (![1, 2, 3, 4, 5, 6].includes(q.marks)) say(at, "marks must be 1 to 6");
      if (!TYPES.includes(q.type)) say(at, `type must be one of ${TYPES}`);
      if (!String(q.q || "").trim() || String(q.q).length > 3000) say(at, "question missing or too long");
      if (!String(q.answer || "").trim()) say(at, "answer missing");
      // leftovers of PDF extraction: a marks number glued before "(i)", section headings, mojibake
      if (/\s[1-6] \((i|a)\)|Answer Questions|SECTION [A-E]|[¢¤§]/.test(`${q.q} ${(q.options || []).join(" ")}`)) say(at, "paper residue in the question text");
      if (q.type === "mcq" && (!Array.isArray(q.options) || q.options.length !== 4)) say(at, "an mcq needs 4 options");
      if (!Array.isArray(q.sources) || !q.sources.length || q.sources.some((id) => !sources.has(id))) say(at, "sources must list known source ids");
      if (q.asked !== new Set(q.sources).size) say(at, "asked must equal the number of distinct sources");
    }
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(root, { recursive: true }).filter((f) => f.endsWith(".json")).map((f) => path.join(root, f));
  const problems = files.flatMap((file) => check(path.resolve(file), JSON.parse(fs.readFileSync(file, "utf8"))));
  for (const file of files) {
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    const count = (data.chapters || []).reduce((n, c) => n + c.questions.length, 0);
    console.log(`${path.relative(root, path.resolve(file))}: ${count} questions in ${(data.chapters || []).filter((c) => c.questions.length).length} chapters`);
  }
  if (problems.length) { console.error(problems.slice(0, 50).join("\n")); console.error(`${problems.length} problems`); process.exit(1); }
  console.log("ok");
}
