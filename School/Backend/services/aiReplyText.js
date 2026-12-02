// Turning a Gemini reply into text a student may see.

/** The answer text of a reply: every text part except the model's own thinking. */
export function replyText(data) {
  const parts = data?.candidates?.[0]?.content?.parts || [];
  return parts
    .filter((part) => typeof part?.text === "string" && !part.thought)
    .map((part) => part.text)
    .join("")
    .trim();
}

// Planning notes some models write instead of an answer: their brief, drafts, or the
// instructions echoed back. A reply like this is treated as a failed model.
const LEAK_PATTERNS = [
  /\bUser Role\s*:/i,
  /\b(Primary|Secondary) Goal\s*:/i,
  /\bCommunication Style\s*:/i,
  /\bDraft \d+\b/i,
  /\bSystem instructions\s*:/i,
  /\bYou are Kanthast Support Assistant\b/i,
  /\bSpecific Constraint\b/i,
  /\bRefining for Class\b/i,
];

export const looksLikeLeakedReasoning = (text = "") => LEAK_PATTERNS.some((pattern) => pattern.test(text));

// Only models that write chat text; audio, image, embedding and live models cannot answer.
export const isChatModel = (model = "") =>
  /^gemini-/.test(model) && !/(tts|image|embed|live|audio|vision|aqa|native|robotics|computer-use)/i.test(model);
