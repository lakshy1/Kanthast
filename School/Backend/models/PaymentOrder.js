import mongoose from "mongoose";

// One row per checkout. The server writes the price here when the order is made; a payment must match it.
// Kept after an account is deleted: it is a financial record.
const paymentOrderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    planId: { type: String, required: true },
    years: { type: Number, required: true },
    schoolClass: { type: String, required: true },
    amount: { type: Number, required: true }, // in paise
    currency: { type: String, required: true },
    razorpayOrderId: { type: String, required: true, unique: true },
    status: { type: String, enum: ["created", "paid"], default: "created" },
    paymentId: { type: String, default: "" },
    paidAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model("PaymentOrder", paymentOrderSchema);
