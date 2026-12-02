import { createRequire } from "module";
const require = createRequire("/Users/lakshya/Projects/09-Kanthast/School/Backend/package.json");
const { MongoClient } = require("mongodb");
const c = await MongoClient.connect("mongodb://127.0.0.1:27099");
const db = c.db("kanthast_demo");
const email = process.argv[2];
await db.collection("otps").deleteMany({ email });
await db.collection("otps").insertOne({ email, otp: "424242", createdAt: new Date(), updatedAt: new Date() });
await c.close();
const r = await fetch("http://localhost:4111/api/v1/auth/signup", { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ firstName: process.argv[3], lastName: process.argv[4], email, password: "Demo@12345", accountType: "Student", otp: "424242", schoolClass: process.argv[5] }) });
console.log(r.status, (await r.text()).slice(0, 200));
