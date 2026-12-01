import crypto from "crypto";
import PaymentOrder from "../models/PaymentOrder.js";
import User from "../models/User.js";

/** True when `signature` is Razorpay's HMAC-SHA256 of `data` under `secret`. */
export function signatureMatches(secret, data, signature) {
  if (!secret || !data || typeof signature !== "string") return false;
  const expected = Buffer.from(crypto.createHmac("sha256", secret).update(data).digest("hex"));
  const given = Buffer.from(signature);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

/** The payment took the money this order asked for. */
export const paysOrder = (payment, order) =>
  payment?.status === "captured" &&
  payment.order_id === order.razorpayOrderId &&
  Number(payment.amount) === order.amount &&
  payment.currency === order.currency;

/**
 * Starts or extends the plan an order paid for, exactly once however often it is called (the browser and the
 * webhook both call it). Returns "activated", "already", "unpaid" or "no-account".
 */
export async function activatePlan(order, payment) {
  if (!paysOrder(payment, order)) return "unpaid";
  const now = new Date();
  // One atomic write: the same step records the order on the user and moves the end date, so a retry or a
  // second caller cannot add the time twice.
  const { modifiedCount } = await User.updateOne(
    { _id: order.user, appliedOrders: { $ne: order.razorpayOrderId } },
    [
      {
        $set: {
          subscriptionPurchased: true,
          subscriptionPurchasedOn: now,
          // A plan still running is extended from its end date, otherwise it starts today.
          subscriptionValidTill: {
            $dateAdd: { startDate: { $max: ["$subscriptionValidTill", now] }, unit: "year", amount: order.years },
          },
        schoolClass: order.schoolClass,
          subscriptionPlan: order.planId,
          subscriptionAmount: order.amount / 100,
          subscriptionCurrency: order.currency,
          subscriptionPaymentId: payment.id,
          appliedOrders: { $concatArrays: [{ $ifNull: ["$appliedOrders", []] }, [order.razorpayOrderId]] },
        },
      },
    ],
    { updatePipeline: true }
  );
  if (!modifiedCount && !(await User.exists({ _id: order.user, appliedOrders: order.razorpayOrderId }))) {
    console.error("[payments] money taken but the account is gone, refund it:", order.razorpayOrderId, payment.id);
    return "no-account";
  }
  await PaymentOrder.updateOne(
    { _id: order._id, status: "created" },
    { $set: { status: "paid", paymentId: payment.id, paidAt: now } }
  );
  return modifiedCount ? "activated" : "already";
}
