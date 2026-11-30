import test from "node:test";
import assert from "node:assert/strict";
import { isInterfaceIssueMessage, isLockedVideoQuestion, isSubscriptionQuestion } from "../services/chatIntent.js";

const matched = (text) => isSubscriptionQuestion(text) || isLockedVideoQuestion(text) || isInterfaceIssueMessage(text);

test("study questions reach the tutor", () => {
  for (const text of [
    "How does a plant make food?",
    "Name the planets",
    "Give an explanation of cos theta",
    "What is the cost price if the selling price is 120 and profit is 20%?",
    "Find the cost of 5 pens",
    "What is percentage error?",
    "I can't understand photosynthesis",
    "Which bones are broken most often?",
    "How do I debug this loop?",
    "Make me a study plan",
    "What are inborn errors of metabolism?",
    "Explain the lock and key model of enzymes",
  ]) assert.equal(matched(text), false, text);
});

test("support questions still get the support reply", () => {
  for (const text of ["pricing?", "What is the subscription price?", "How much is the course?"]) assert.ok(isSubscriptionQuestion(text), text);
  for (const text of ["My videos are locked", "how do I unlock lessons"]) assert.ok(isLockedVideoQuestion(text), text);
  for (const text of ["The video is not playing", "I can’t log in", "OTP not received", "There is a bug in the app", "I cannot open the lecture"]) {
    assert.ok(isInterfaceIssueMessage(text), text);
  }
});
