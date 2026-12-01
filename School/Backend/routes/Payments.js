import express from "express";
import { createOrder, getPlans, razorpayWebhook, verifyPayment } from "../controllers/Payment.js";
import { auth } from "../middleware/Auth.js";
import { rateLimit } from "../middleware/RateLimit.js";

// Orders are refused until payments are open (see canSell in controllers/Payment.js).
const router = express.Router();
const orderLimiter = rateLimit({ name: "order", windowMs: 10 * 60_000, max: 10 });
const verifyLimiter = rateLimit({ name: "verify", windowMs: 10 * 60_000, max: 30 });

router.get("/plans", getPlans);
router.post("/webhook", razorpayWebhook); // signed by Razorpay instead of a login
router.post("/order", auth, orderLimiter, createOrder);
router.post("/verify", auth, verifyLimiter, verifyPayment);

export default router;
