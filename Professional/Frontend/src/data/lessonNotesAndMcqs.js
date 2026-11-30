import { getCheckpointMcq } from "./lectureCheckpointMcq";

export function getLessonNotesAndMcqs({ videoId = "", title = "", section = "", module = "" } = {}) {
  const primaryMcq = getCheckpointMcq({ videoId, title, section, module });
  const topic = (title || section || module || "this clinical topic").trim();
  const subject = (module || section || "this module").trim();

  const keyPoints = [
    primaryMcq.explanation,
    `Anchor ${topic} to its underlying anatomical, biochemical, or physiological mechanism in ${subject}.`,
    "Differentiate classic first-line findings from high-yield distractor presentations before selecting an option.",
  ];

  const secondMcq = {
    stem: `Clinical Reasoning (${topic}): When encountering a vignette testing ${topic}, what is the safest high-yield strategy?`,
    options: [
      `Correlate the bedside clues with the primary pathophysiology of ${topic}`,
      "Select the rarest eponym regardless of patient presentation",
      "Rely on a single isolated keyword without checking timeline or labs",
      "Ignore pharmacological or anatomical contraindications",
    ],
    correctIndex: 0,
    explanation: `Linking clinical findings directly to the mechanism of ${topic} eliminates distractor traps on NEET-PG, INI-CET, and USMLE.`,
  };

  return {
    title: topic,
    chapter: section || "",
    subject,
    keyPoints,
    boardTip: `High-yield pearl: ${primaryMcq.explanation}`,
    mcqs: [primaryMcq, secondMcq],
  };
}
