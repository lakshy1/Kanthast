import test, { mock } from "node:test";
import assert from "node:assert/strict";
import User from "../models/User.js";
import { getSettings } from "../controllers/Profile.js";

test("saved settings are returned as saved, not replaced by the defaults", async () => {
  const user = new User({ settings: { appearance: "Dark", leaderboardVisible: true } });
  mock.method(User, "findById", async () => user);
  let body;
  await getSettings({ user: { id: user.id } }, { status() { return this; }, json(sent) { body = sent; } });
  assert.equal(body.settings.appearance, "Dark");
  assert.equal(body.settings.leaderboardVisible, true);
  assert.equal(body.settings.autoplayNextLecture, true, "unset ones keep their default");
  assert.ok(!("_doc" in body.settings));
  mock.restoreAll();
});
