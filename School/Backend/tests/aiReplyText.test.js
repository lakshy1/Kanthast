import test from "node:test";
import assert from "node:assert/strict";
import { isChatModel, looksLikeLeakedReasoning, replyText } from "../services/aiReplyText.js";

test("thinking parts are dropped and answer parts joined", () => {
  const data = { candidates: [{ content: { parts: [{ text: "plan the answer", thought: true }, { text: "We write big " }, { text: "numbers this way." }] } }] };
  assert.equal(replyText(data), "We write big numbers this way.");
  assert.equal(replyText({}), "");
});

test("leaked planning notes are caught, real answers pass", () => {
  const leaked = "User Role: Kanthast Support Assistant. Primary Goal: Resolve platform issues. Draft 1 (Mental): We use scientific notation";
  assert.equal(looksLikeLeakedReasoning(leaked), true);
  assert.equal(looksLikeLeakedReasoning("System instructions:\nYou are Kanthast Support Assistant."), true);
  for (const ok of [
    "We write very big numbers in scientific notation to make them easy to read.",
    "The primary goal of photosynthesis is to make food.",
    "Your first draft of the essay should have three paragraphs.",
  ]) assert.equal(looksLikeLeakedReasoning(ok), false, ok);
});

test("only chat models are tried", () => {
  for (const m of ["gemini-2.5-flash", "gemini-flash-lite-latest"]) assert.equal(isChatModel(m), true, m);
  for (const m of ["gemma-3-27b-it", "gemini-2.5-flash-preview-tts", "gemini-embedding-001", "gemini-2.0-flash-live-001", "imagen-4.0", "gemini-2.5-flash-image"]) assert.equal(isChatModel(m), false, m);
});
