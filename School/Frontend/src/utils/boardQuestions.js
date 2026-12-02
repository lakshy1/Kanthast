// Board questions: real CBSE questions by class, subject and chapter, from src/data/qna/class-<n>/<subject>.json.
// Each subject's file loads only when it is opened.
const FILES = import.meta.glob("../data/qna/class-*/*.json", { import: "default" });

const slug = (subject) => String(subject).toLowerCase().replace(/\s+/g, "-");
const keyOf = (schoolClass, subject) => `../data/qna/class-${schoolClass}/${slug(subject)}.json`;

/** True when this class and subject have board questions. */
export const hasBoardQuestions = (schoolClass, subject) => Boolean(FILES[keyOf(schoolClass, subject)]);

/** The subject's bank: { class, subject, sources, chapters: [{ no, title, questions }] }, or null. */
export async function loadBoardQuestions(schoolClass, subject) {
  const load = FILES[keyOf(schoolClass, subject)];
  return load ? load() : null;
}

const words = (text) => String(text).toLowerCase().replace(/[^a-z0-9\p{Script=Devanagari}]+/gu, " ").trim();
/** The chapter number for a chapter title as the library names it, or 0. */
export function chapterNoFor(chapters, title) {
  const wanted = words(title).replace(/^(chapter|ch)\s*\d+\s*/, "");
  const found = chapters.find((c) => words(c.title) === wanted) || chapters.find((c) => wanted && (words(c.title).includes(wanted) || wanted.includes(words(c.title))));
  return found?.no || 0;
}
