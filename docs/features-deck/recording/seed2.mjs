import { createRequire } from "module";
const require = createRequire("/Users/lakshya/Projects/09-Kanthast/School/Backend/package.json");
const { MongoClient } = require("mongodb");
const c = await MongoClient.connect("mongodb://127.0.0.1:27099");
const db = c.db("kanthast_demo");
const u = Object.fromEntries((await db.collection("users").find({ schoolClass: "8" }).toArray()).map(x => [x.firstName, x._id]));
const now = Date.now(), H = 3600000;
await db.collection("doubts").deleteMany({}); await db.collection("doubtreplies").deleteMany({});
const D = [
  ["Diya", "Mathematics", "Powers and Exponents", "Why is any number to the power 0 equal to 1?", "I get that 2^3 is 8, but 2^0 = 1 feels strange. Why isn't it 0?", 5,
    [["Kabir", "Keep dividing by 2: 2^3 = 8, 2^2 = 4, 2^1 = 2, so the next step 2^0 is 2 ÷ 2 = 1."]], true],
  ["Vihaan", "Science", "Exploring the Investigative World of Science", "What makes a question 'testable'?", "Our teacher said only some questions can be tested. How do I tell which ones?", 3, [], false],
  ["Ananya", "Mathematics", "A Story of Numbers", "Why do Roman numerals have no zero?", "", 7,
    [["Ishita", "They counted things that existed, like cows or coins. You never need a symbol to count nothing!"]], false],
  ["Rohan", "English", "", "Is 'data' singular or plural?", "My book says 'the data are', but everyone says 'the data is'.", 2, [], false],
];
for (const [who, subject, chapter, title, body, helpful, replies, accepted] of D) {
  const t = new Date(now - (D.length + 2) * 5 * H + Math.random() * H);
  const d = await db.collection("doubts").insertOne({ author: u[who], schoolClass: "8", subject, chapter, title, body, status: "live", holdReason: "", modVersion: 1, acceptedReply: null, replyCount: replies.length, helpfulCount: helpful, createdAt: t, updatedAt: t, lastActivityAt: t });
  for (const [rw, rb] of replies) {
    const r = await db.collection("doubtreplies").insertOne({ doubt: d.insertedId, author: u[rw], isAI: false, requestedBy: null, body: rb, status: "live", holdReason: "", modVersion: 1, helpfulCount: 4, createdAt: new Date(t.getTime() + H), updatedAt: new Date(t.getTime() + H) });
    if (accepted) await db.collection("doubts").updateOne({ _id: d.insertedId }, { $set: { acceptedReply: r.insertedId } });
  }
}
console.log("doubts", await db.collection("doubts").countDocuments());
await c.close();
