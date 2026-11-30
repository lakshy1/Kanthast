#!/usr/bin/env node
// Lists existing students whose first name breaks the name rules or is refused by the AI check.
// It only reads. Rename the ones you agree with in the admin panel.
// Usage (in School/Backend): node scripts/check-names.mjs
import "../config/env.js";
import mongoose from "mongoose";
import User from "../models/User.js";
import { isValidName } from "../services/doubtModeration.js";
import { blockedNames } from "../services/nameCheck.js";

const BATCH = 50;
// Read only: no collections or indexes are created by connecting.
await mongoose.connect(process.env.MONGODB_URL, {
  dbName: process.env.MONGODB_DB || "kanthast_school",
  autoIndex: false,
  autoCreate: false,
});
const users = await User.find({ accountType: { $ne: "Admin" } }).select("firstName").lean();
const flagged = new Map(users.filter((u) => !isValidName(u.firstName)).map((u) => [u, "rules"]));
const rest = users.filter((u) => !flagged.has(u));
let unchecked = 0;
for (let i = 0; i < rest.length; i += BATCH) {
  const batch = rest.slice(i, i + BATCH);
  try {
    for (const at of await blockedNames(batch.map((u) => u.firstName.trim()))) flagged.set(batch[at], "AI");
  } catch (error) {
    unchecked += batch.length;
    console.error(`AI check failed for ${batch.length} name(s): ${error.message}`);
  }
}
for (const [user, why] of flagged) console.log(`${user._id}  ${why.padEnd(5)}  ${JSON.stringify(user.firstName)}`);
console.log(`\nChecked ${users.length} account(s): ${flagged.size} flagged, ${unchecked} not checked by AI.`);
await mongoose.disconnect();
process.exit(unchecked ? 1 : 0);
