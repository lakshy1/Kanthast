import test, { mock } from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";

process.env.RAZORPAY_KEY = "rzp_test_unit";
process.env.RAZORPAY_SECRET = "unit-secret";
process.env.RAZORPAY_WEBHOOK_SECRET = "hook-secret";
const { createOrder, razorpayWebhook, verifyPayment } = await import("../controllers/Payment.js");
const { instance } = await import("../config/razorpay.js");
const { paysOrder } = await import("../services/payments.js");
const { planEnd, PLANS } = await import("../services/plans.js");
const { default: PaymentOrder } = await import("../models/PaymentOrder.js");

const sign = (secret, data) => crypto.createHmac("sha256", secret).update(data).digest("hex");
const call = async (handler, req) => {
  const res = { status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; }, set() { return this; } };
  await handler({ header: () => undefined, body: {}, ...req }, res);
  return res;
};
const ORDER = { razorpayOrderId: "order_1", amount: 500000, currency: "INR" };
const PAID = { status: "captured", order_id: "order_1", amount: 500000, currency: "INR" };

test("no order is created while payments are closed", async () => {
  delete process.env.PAYMENTS_OPEN;
  delete process.env.REFUND_POLICY_PUBLISHED;
  process.env.LECTURES_LIVE = "true";
  const created = mock.method(instance.orders, "create", async () => ({ id: "order_x" }));
  const res = await call(createOrder, { user: { _id: "u1", schoolClass: "9" }, body: { planId: PLANS[0].id } });
  assert.equal(res.code, 503);
  assert.equal(created.mock.callCount(), 0);
  mock.restoreAll();
});

test("the server sets the price, whatever the browser sends", async () => {
  process.env.PAYMENTS_OPEN = "true";
  process.env.REFUND_POLICY_PUBLISHED = "true";
  process.env.LECTURES_LIVE = "true";
  const created = mock.method(instance.orders, "create", async () => ({ id: "order_1" }));
  const saved = mock.method(PaymentOrder, "create", async () => ({}));
  const res = await call(createOrder, { user: { _id: "u1", schoolClass: "9" }, body: { planId: PLANS[0].id, amount: 1, currency: "USD" } });
  assert.equal(res.code, 201);
  assert.equal(created.mock.calls[0].arguments[0].amount, PLANS[0].amount * 100);
  assert.equal(saved.mock.calls[0].arguments[0].currency, "INR");
  assert.equal((await call(createOrder, { user: { _id: "u1" }, body: { planId: "free" } })).code, 400);
  delete process.env.PAYMENTS_OPEN;
  delete process.env.REFUND_POLICY_PUBLISHED;
  mock.restoreAll();
});

test("forged or missing signatures are refused before the database is touched", async () => {
  const looked = mock.method(PaymentOrder, "findOne", async () => null);
  for (const signature of [undefined, "", "abc", sign("wrong-secret", "order_1|pay_1"), { $ne: null }]) {
    const res = await call(verifyPayment, { user: { _id: "u1" }, body: { razorpay_order_id: "order_1", razorpay_payment_id: "pay_1", razorpay_signature: signature } });
    assert.equal(res.code, 400);
  }
  const rawBody = Buffer.from('{"event":"order.paid"}');
  const bad = await call(razorpayWebhook, { rawBody, header: () => sign("wrong-secret", rawBody) });
  assert.equal(bad.code, 400);
  assert.equal(looked.mock.callCount(), 0);
  mock.restoreAll();
});

test("only a captured payment of the exact amount, currency and order pays for it", () => {
  assert.equal(paysOrder(PAID, ORDER), true);
  for (const change of [{ status: "authorized" }, { status: "failed" }, { amount: 100 }, { currency: "USD" }, { order_id: "order_2" }]) {
    assert.equal(paysOrder({ ...PAID, ...change }, ORDER), false, JSON.stringify(change));
  }
});

test("a plan an admin turns on always has an end date, one year by default", () => {
  const now = new Date("2026-12-01T00:00:00Z");
  assert.equal(planEnd(undefined, null, now).toISOString(), "2027-12-01T00:00:00.000Z");
  assert.equal(planEnd("", "2026-01-01", now).toISOString(), "2027-12-01T00:00:00.000Z");
  assert.equal(planEnd(null, "2027-03-01T00:00:00Z", now).toISOString(), "2027-03-01T00:00:00.000Z");
  assert.equal(planEnd("2027-06-30T00:00:00Z", null, now).toISOString(), "2027-06-30T00:00:00.000Z");
  assert.equal(planEnd("forever", null, now), null);
});

test("payments stay closed until the refund policy is published, even with the switch on", async () => {
  process.env.PAYMENTS_OPEN = "true";
  process.env.REFUND_POLICY_PUBLISHED = "true";
  delete process.env.REFUND_POLICY_PUBLISHED;
  const created = mock.method(instance.orders, "create", async () => ({ id: "order_x" }));
  const res = await call(createOrder, { user: { _id: "u1", schoolClass: "9" }, body: { planId: PLANS[0].id } });
  assert.equal(res.code, 503);
  assert.equal(created.mock.callCount(), 0);
  delete process.env.PAYMENTS_OPEN;
  delete process.env.REFUND_POLICY_PUBLISHED;
  mock.restoreAll();
});
