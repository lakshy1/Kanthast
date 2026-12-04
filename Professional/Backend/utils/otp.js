import crypto from "crypto";
import OTP from "../models/OTP.js";

export const MAX_OTP_ATTEMPTS = 5;

export const newOtpCode = () => String(crypto.randomInt(100000, 1000000));

/**
 * True when `code` matches the newest code sent to `email`. Every check spends one of 5 attempts,
 * claimed in a single database step so parallel guesses cannot exceed it; after that the person
 * must ask for a new code (which replaces this one).
 */
export async function checkOtp(email, code) {
  const sent = await OTP.findOne({ email }).sort({ createdAt: -1 });
  if (!sent || typeof code !== "string" || !code) return false;
  const claimed = await OTP.updateOne({ _id: sent._id, attempts: { $lt: MAX_OTP_ATTEMPTS } }, { $inc: { attempts: 1 } });
  if (!claimed.modifiedCount) return false;
  const a = Buffer.from(sent.otp);
  const b = Buffer.from(code);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
