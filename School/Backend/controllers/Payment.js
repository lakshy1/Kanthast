import { instance } from "../config/razorpay.js";
import PaymentOrder from "../models/PaymentOrder.js";
import { activatePlan, signatureMatches } from "../services/payments.js";
import { paymentsOpen } from "../services/lessonAccess.js";
import { findPlan, PLAN_CLASSES, PLANS, rupees } from "../services/plans.js";
import { textField } from "../utils/textInput.js";

const CLOSED = "Payments are not open yet. Nothing can be charged.";
const PENDING = "Your payment is still being confirmed. If money was taken, your plan starts by itself within a few minutes.";
const fail = (res, status, message) => res.status(status).json({ success: false, message });

const canSell = () => paymentsOpen() && Boolean(instance);

export const getPlans = (_req, res) => {
  res.set("Cache-Control", "public, max-age=60");
  return res.status(200).json({
    success: true,
    open: canSell(),
    plans: PLANS.map((plan) => ({ ...plan, price: rupees(plan.amount) })),
  });
};

// The browser names a plan; the server decides what it costs.
export const createOrder = async (req, res) => {
  if (!canSell()) return fail(res, 503, CLOSED);
  try {
    const plan = findPlan(textField(req.body?.planId));
    if (!plan) return fail(res, 400, "Choose a plan.");
    // A plan covers the class on the account. A student with none chooses it here, and it is saved on payment.
    const schoolClass = req.user.schoolClass || textField(req.body?.schoolClass);
    if (!PLAN_CLASSES.includes(schoolClass)) return fail(res, 400, "Plans are available for Classes VIII to X.");
    const amount = plan.amount * 100;
    const order = await instance.orders.create({
      amount,
      currency: plan.currency,
      receipt: `${plan.id}-${Date.now()}`,
      notes: { userId: String(req.user._id), planId: plan.id },
    });
    await PaymentOrder.create({
      user: req.user._id,
      planId: plan.id,
      years: plan.years,
      schoolClass,
      amount,
      currency: plan.currency,
      razorpayOrderId: order.id,
    });
    return res.status(201).json({ success: true, keyId: process.env.RAZORPAY_KEY, orderId: order.id, amount, currency: plan.currency });
  } catch (error) {
    console.error("[payments:order]", error?.error?.description || error?.message || error);
    return fail(res, 502, "Could not start the payment. Please try again.");
  }
};

// Called by the browser when Razorpay's window reports success.
export const verifyPayment = async (req, res) => {
  const orderId = textField(req.body?.razorpay_order_id);
  const paymentId = textField(req.body?.razorpay_payment_id);
  const signature = textField(req.body?.razorpay_signature);
  if (!orderId || !paymentId || !signatureMatches(process.env.RAZORPAY_SECRET, `${orderId}|${paymentId}`, signature)) {
    return fail(res, 400, "This payment could not be verified.");
  }
  try {
    const order = await PaymentOrder.findOne({ razorpayOrderId: orderId, user: req.user._id });
    if (!order || !instance) return fail(res, 404, "Order not found.");
    let payment = await instance.payments.fetch(paymentId);
    if (payment.status === "authorized" && payment.order_id === orderId) {
      // Capture can lose a race with Razorpay's automatic capture; then the fresh status says so.
      payment = await instance.payments
        .capture(paymentId, order.amount, order.currency)
        .catch(() => instance.payments.fetch(paymentId));
    }
    const result = await activatePlan(order, payment);
    if (result !== "activated" && result !== "already") return fail(res, 409, PENDING);
    return res.status(200).json({ success: true, message: "You are on Pro now." });
  } catch (error) {
    console.error("[payments:verify]", error?.error?.description || error?.message || error);
    return fail(res, 502, PENDING);
  }
};

// Called by Razorpay, so a plan starts even if the student closed the browser. Subscribe it to "order.paid".
export const razorpayWebhook = async (req, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return fail(res, 503, "Webhook is not set up.");
  if (!signatureMatches(secret, req.rawBody, req.header("x-razorpay-signature"))) {
    return fail(res, 400, "Bad signature.");
  }
  try {
    const payment = req.body?.payload?.payment?.entity;
    const orderId = textField(payment?.order_id);
    // Other events, and orders that belong to the other Kanthast app, are acknowledged and ignored.
    const wanted = ["order.paid", "payment.captured"].includes(req.body?.event);
    const order = wanted && orderId ? await PaymentOrder.findOne({ razorpayOrderId: orderId }) : null;
    if (order) await activatePlan(order, payment);
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("[payments:webhook]", error?.message || error);
    return fail(res, 500, "Try again."); // Razorpay retries
  }
};
