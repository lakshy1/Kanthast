import test, { mock } from "node:test";
import assert from "node:assert/strict";
import LessonVideo from "../models/LessonVideo.js";
import PlaybackStream from "../models/PlaybackStream.js";
import { getLessonKey, getMediaPlaylist } from "../controllers/Playback.js";
import { isValidName } from "../services/doubtModeration.js";
import { contactAutoReplyTemplate, contactMessageTemplate } from "../mail/templates/contactMessage.js";

const LESSON = "c8-science-ch01-t01";
const STREAM = "11111111-2222-3333-4444-555555555555";
const response = () => ({
  status(code) { this.code = code; return this; },
  json(data) { this.body = data; return this; },
  set() { return this; },
});
const request = (accountType = "Student") => ({
  user: { _id: "u1", accountType },
  params: { lessonId: LESSON, variant: "v0" },
  header: () => STREAM,
});

test("a hidden lesson gives students neither playlist nor key", async () => {
  mock.method(LessonVideo, "exists", async () => null);
  for (const handler of [getMediaPlaylist, getLessonKey]) {
    const res = response();
    await handler(request(), res);
    assert.equal(res.code, 404);
  }
  mock.restoreAll();
});

test("a stream only serves the lesson it was started for", async () => {
  mock.method(LessonVideo, "exists", async () => ({ _id: 1 }));
  const asked = [];
  const none = (filter) => { asked.push(filter); return { lean: async () => null }; };
  mock.method(PlaybackStream, "findOne", none);
  mock.method(PlaybackStream, "findOneAndUpdate", none);
  for (const handler of [getMediaPlaylist, getLessonKey]) {
    const res = response();
    await handler(request(), res);
    assert.equal(res.code, 409);
  }
  assert.deepEqual(asked.map((f) => f.lessonId), [LESSON, LESSON]);
  mock.restoreAll();
});

test("first names allow real names and refuse contact details and markup", () => {
  for (const name of ["Asha", "A. K.", "D'Souza", "Mary-Jane", "अनन्या"]) assert.ok(isValidName(name), name);
  for (const name of ["9876543210", "call me 98765", "x@y.com", "www.site.com", "<b>x</b>", "", null]) {
    assert.equal(isValidName(name), false, String(name));
  }
});

test("contact emails escape what the sender typed, and the auto reply repeats none of it", () => {
  const evil = '<a href="https://evil.example">click</a>';
  assert.doesNotMatch(contactMessageTemplate(evil, evil, evil, evil), /<a href/);
  assert.equal(contactAutoReplyTemplate.length, 0);
});
