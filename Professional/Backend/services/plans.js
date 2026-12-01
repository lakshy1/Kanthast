// The only place Professional prices are written. Screens read them from GET /payments/plans;
// the chat assistant and checkout import them.
export const PLANS = [
  { id: "medical-1y", years: 1, amount: 10000, currency: "INR" },
  { id: "medical-2y", years: 2, amount: 18000, currency: "INR" },
];

export const rupees = (amount) => `Rs ${amount.toLocaleString("en-IN")}`;
export const findPlan = (id) => PLANS.find((plan) => plan.id === id) || null;
export const priceList = () =>
  PLANS.map((p) => `${rupees(p.amount)} for ${p.years === 1 ? "1 year" : `${p.years} years`}`).join(", or ");

/**
 * The end date to store when an admin turns a plan on. Every plan ends: the date asked for, else the
 * current one if it is still ahead, else one year from now. Null when the date asked for is not a date.
 */
export function planEnd(requested, current, now = new Date()) {
  if (requested) {
    const date = new Date(requested);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (current && new Date(current) > now) return new Date(current);
  const oneYear = new Date(now);
  oneYear.setFullYear(oneYear.getFullYear() + 1);
  return oneYear;
}
