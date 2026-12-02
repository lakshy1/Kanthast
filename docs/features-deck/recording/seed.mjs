// Demo data for the throwaway DB only (mongodb://127.0.0.1:27099/kanthast_demo).
import { createRequire } from "module";
import fs from "fs";
const require = createRequire("/Users/lakshya/Projects/09-Kanthast/School/Backend/package.json");
const { MongoClient, ObjectId } = require("mongodb");
const bcrypt = require("bcrypt");
const c = await MongoClient.connect("mongodb://127.0.0.1:27099");
const db = c.db("kanthast_demo");
const now = Date.now(), DAY = 86400000;
const man = JSON.parse(fs.readFileSync("/Users/lakshya/Projects/09-Kanthast/School/Backend/data/lesson-manifest.json")).lessons;
await db.collection("lessonvideos").deleteMany({});
await db.collection("lessonvideos").insertMany(man.map(l => ({ lessonId: l.lessonId, durationSec: l.durationSec, status: "live", publishedAt: new Date(now - 20 * DAY), createdAt: new Date(), updatedAt: new Date() })));
const c8 = man.filter(l => l.class === 8).map(l => l.lessonId);

// classmates
const names = [["Diya", "Iyer"], ["Kabir", "Mehta"], ["Ananya", "Rao"], ["Vihaan", "Gupta"], ["Ishita", "Nair"], ["Rohan", "Das"]];
const hash = await bcrypt.hash("Demo@12345", 10);
const users = db.collection("users");
await users.deleteMany({ email: /@classmate\.example$/ });
for (const [f, l] of names) {
  const p = await db.collection("profiles").insertOne({ email: `${f.toLowerCase()}@classmate.example`, contactNumber: "" });
  await users.insertOne({ firstName: f, lastName: l, email: `${f.toLowerCase()}@classmate.example`, password: hash, accountType: "Student", schoolClass: "8",
    additionalDetails: p.insertedId, image: "", settings: { leaderboardVisible: true }, createdAt: new Date(now - 30 * DAY), updatedAt: new Date(), active: true, approved: true });
}
const all = await users.find({ schoolClass: "8" }).toArray();
await users.updateMany({ schoolClass: "8" }, { $set: { "settings.leaderboardVisible": true } });
await db.collection("parentconsents").deleteMany({});
await db.collection("parentconsents").insertMany(all.map(u => ({ user: u._id, parentName: "Parent", parentEmail: "parent@example.com", status: "approved", approvedAt: new Date(now - 10 * DAY), termsVersion: "", createdAt: new Date(), updatedAt: new Date(), attempts: 0 })));

// viewing history: Aarav studies every day for 9 days; classmates vary
await db.collection("playbacklogs").deleteMany({});
const logs = [];
all.forEach((u, ui) => {
  const aarav = u.firstName === "Aarav";
  for (let d = 0; d < 14; d++) {
    if (!aarav && (d + ui) % 3 === 0) continue;
    if (aarav && d > 8) continue;
    const per = aarav ? 1 + (d % 3) : 1 + ((ui + d) % 3);
    for (let k = 0; k < per; k++) {
      const start = new Date(now - d * DAY - (k + 1) * 3600000 - 2 * 3600000);
      const sec = 120 + ((d * 37 + k * 53 + ui * 11) % 80);
      logs.push({ user: u._id, streamId: `demo-${ui}-${d}-${k}`, lessonId: c8[(d * 2 + k + ui) % c8.length], startedAt: start, lastSeenAt: new Date(start.getTime() + sec * 1000), watchedSeconds: sec, ip: "", userAgent: "demo", createdAt: start, updatedAt: start });
    }
  }
});
await db.collection("playbacklogs").insertMany(logs);
console.log("lessons", man.length, "users", all.map(u => u.firstName).join(","), "logs", logs.length);
await c.close();
