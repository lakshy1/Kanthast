import { usePlans } from "../utils/plans";

// The wording of the Medicine plans, shared by the homepage, pricing and subscription pages. The prices come
// from the server. One library serves NEET PG, INI CET and USMLE. Lectures are still being released, so plan
// copy promises access to lectures as they are released, never a complete library.
const COPY = [
  { id: "medical-1y", title: "Medicine library", durationLabel: "1 Year Plan", highlight: false },
  { id: "medical-2y", title: "Medicine library", durationLabel: "2 Year Plan", highlight: true },
];

const rupees = (amount) => `Rs ${amount.toLocaleString("en-IN")}`;

export function useMedicalPlans() {
  const { data } = usePlans();
  const [one, two] = COPY.map((copy) => data?.plans?.find((plan) => plan.id === copy.id));
  const saving = one && two ? 2 * one.amount - two.amount : 0;
  const twoYear =
    saving > 0
      ? `${rupees(two.amount / 2)} a year for two years, ${rupees(saving)} less than two 1 year plans.`
      : "Two years of access.";
  return [
    {
      ...COPY[0],
      priceLabel: one?.price || "…",
      desc: "One year of access to every locked lecture and image in the Medicine library, including lectures as they are released.",
    },
    {
      ...COPY[1],
      priceLabel: two?.price || "…",
      desc: `${twoYear} Covers a full preparation cycle, including lectures as they are released.`,
    },
  ];
}
