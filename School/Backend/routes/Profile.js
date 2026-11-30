import express from "express";
import {
  deleteAccount,
  getProfile,
  getSettings,
  getActiveSessions,
  purchaseSubscription,
  logoutOtherSessions,
  logoutSession,
  updateCurrentSessionLocation,
  updateProfile,
  updateSettings,
} from "../controllers/Profile.js";
import { auth } from "../middleware/Auth.js";
import { rateLimit } from "../middleware/RateLimit.js";

const router = express.Router();

router.get("/", auth, getProfile);
router.get("/settings", auth, getSettings);
router.get("/sessions", auth, getActiveSessions);
// Limited because an email change checks the password and a code.
router.put("/", auth, rateLimit({ name: "profile", windowMs: 15 * 60_000, max: 20 }), updateProfile);
router.put("/settings", auth, updateSettings);
router.put("/subscription", auth, purchaseSubscription);
router.put("/sessions/other/logout", auth, logoutOtherSessions);
router.put("/sessions/location", auth, updateCurrentSessionLocation);
router.delete("/sessions/:sessionId", auth, logoutSession);
router.delete("/account", auth, deleteAccount);

export default router;
