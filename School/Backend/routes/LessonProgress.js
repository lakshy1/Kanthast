import express from "express";
import { auth } from "../middleware/Auth.js";
import { rateLimit } from "../middleware/RateLimit.js";
import { syncProgress } from "../controllers/LessonProgress.js";

const router = express.Router();
router.post("/sync", auth, rateLimit({ name: "progress", windowMs: 60_000, max: 120 }), syncProgress);

export default router;
