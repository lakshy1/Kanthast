// The only place School prices are written. Screens read them from GET /payments/plans;
// the chat assistant and checkout import them. A plan covers one class.
export const PLANS = [{ id: "school-class-1y", years: 1, amount: 5000, currency: "INR" }];
export const PLAN_CLASSES = ["8", "9", "10"]; // the classes that have lessons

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
