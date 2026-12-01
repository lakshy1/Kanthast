import express from "express";
import { auth } from "../middleware/Auth.js";
import { notAdmin, requireClass, requireConsent } from "../middleware/Doubts.js";
import { rateLimit } from "../middleware/RateLimit.js";
import { getActivity, getLeaderboard } from "../controllers/Performance.js";

const router = express.Router();
const limiter = rateLimit({ name: "performance", windowMs: 60_000, max: 60 });

router.get("/activity", auth, limiter, getActivity);
// Classmates' names are involved, so the board has the same gate as the class feed.
router.get("/leaderboard", auth, limiter, notAdmin, requireClass, requireConsent, getLeaderboard);

export default router;
