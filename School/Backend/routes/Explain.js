// routes/Explain.js — Doubt Explainer API routes
import express from "express";
import { auth } from "../middleware/Auth.js";
import { rateLimit } from "../middleware/RateLimit.js";
import { onceOnly } from "../middleware/onceOnly.js";
import { endSession, getHistory, getQuota, getSession, startSession, takeTurn } from "../controllers/Explain.js";

const router = express.Router();
const explainLimiter = rateLimit({ name: "explain", windowMs: 60_000, max: 60 });

router.use(auth, explainLimiter);
router.get("/quota", getQuota);
router.post("/session/start", startSession);
router.post("/session/:id/turn", onceOnly, takeTurn);
router.post("/session/:id/end", endSession);
router.get("/history", getHistory);
router.get("/session/:id", getSession);

export default router;
