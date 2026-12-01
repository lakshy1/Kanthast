import { apiFetch } from "./apiBase";

const SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      reject(new Error("Could not load the payment window. Check your connection and try again."));
    };
    document.body.appendChild(script);
  });
}

async function post(token, path, body) {
  const response = await apiFetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) throw new Error(data.message || "The payment could not be completed.");
  return data;
}

/**
 * The server makes the order (and sets the price), Razorpay takes the payment, the server verifies it.
 * Resolves true once the plan is active, false if the student closed the window.
 */
export async function buyPlan({ planId, schoolClass, user }) {
  const token = localStorage.getItem("kanthastToken") || "";
  await loadRazorpay();
  const order = await post(token, "/payments/order", { planId, schoolClass });
  return new Promise((resolve, reject) => {
    new window.Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: "Kanthast Professional",
      prefill: { name: `${user?.firstName || ""} ${user?.lastName || ""}`.trim(), email: user?.email, contact: user?.contactNumber },
      handler: (result) => post(token, "/payments/verify", result).then(() => resolve(true), reject),
      modal: { ondismiss: () => resolve(false) },
    }).open();
  });
}
