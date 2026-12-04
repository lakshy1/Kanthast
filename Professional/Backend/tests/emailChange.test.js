import test, { mock } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import User from "../models/User.js";
import OTP from "../models/OTP.js";
import { updateProfile } from "../controllers/Profile.js";

const call = async (body) => {
  const res = { status(code) { this.code = code; return this; }, json(data) { this.body = data; return this; } };
  await updateProfile({ user: { id: "u1" }, body }, res);
  return res;
};

test("changing the email needs the password and the code sent to the new address", async () => {
  const account = { email: "old@example.com", password: await bcrypt.hash("right-password", 4) };
  mock.method(User, "findById", () => ({ populate: async () => account }));
  mock.method(OTP, "findOne", () => ({ sort: async () => ({ _id: "o1", otp: "123456" }) }));
  mock.method(OTP, "updateOne", async () => ({ modifiedCount: 1 }));
  const email = "new@example.com";
  for (const body of [
    { email },
    { email, currentPassword: "wrong", otp: "123456" },
    { email, currentPassword: "right-password" },
    { email, currentPassword: "right-password", otp: "000000" },
  ]) {
    assert.equal((await call(body)).code, 400, JSON.stringify(body));
    assert.equal(account.email, "old@example.com");
  }
  mock.restoreAll();
});
