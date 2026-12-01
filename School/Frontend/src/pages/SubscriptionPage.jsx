import { useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
// eslint-disable-next-line no-unused-vars
import { motion, useReducedMotion } from "framer-motion";
import {
  getSchoolClassLabel,
  getSelectedSchoolClass,
  schoolClassOptions,
  setSelectedSchoolClass,
} from "../utils/schoolCatalogData";
import { Eyebrow, Accent } from "../components/ui/Brandmarks";
import TiltCard3D from "../components/home/TiltCard3D";
import SCHOOL_CATALOG from "../data/schoolCatalog";
import { getProfile } from "../utils/authApi";
import { buyPlan } from "../utils/checkout";
import { usePlans } from "../utils/plans";

const PLAN_CLASSES = ["8", "9", "10"]; // the classes that have lessons

const readUser = () => {
  try {
    return JSON.parse(localStorage.getItem("kanthastSchoolUser") || "null");
  } catch {
    return null;
  }
};

const formatDate = (value) =>
  new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

export default function SubscriptionPage() {
  const [user, setUser] = useState(readUser);
  const accountClass = user?.schoolClass || "";
  const [chosenClass, setChosenClass] = useState(() => {
    const saved = String(getSelectedSchoolClass());
    return PLAN_CLASSES.includes(saved) ? saved : PLAN_CLASSES[0];
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const reduce = useReducedMotion();
  const { data, isError } = usePlans();
  const plan = data?.plans?.[0];

  // A plan covers the class on the account; only an account without one chooses here.
  const selectedClass = accountClass || chosenClass;
  const sellable = PLAN_CLASSES.includes(selectedClass);
  const classLabel = getSchoolClassLabel(selectedClass);
  const catalogClass = SCHOOL_CATALOG.classes.find((c) => c.name === classLabel);
  const active = Boolean(user?.subscriptionPurchased);

  const selectClass = (value) => {
    setChosenClass(value);
    setSelectedSchoolClass(value);
  };

  const buy = async () => {
    setBusy(true);
    setMessage("");
    try {
      if (await buyPlan({ planId: plan.id, schoolClass: selectedClass, user })) {
        const profile = await getProfile(localStorage.getItem("kanthastSchoolToken") || "");
        localStorage.setItem("kanthastSchoolUser", JSON.stringify(profile.user));
        setUser(profile.user);
        setMessage("You are on Pro now. Thank you!");
      }
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };

  const buttonLabel = !data?.open ? "Coming soon" : active ? "Add one more year" : `Pay ${plan?.price}`;

  return (
    <div className="min-h-screen bg-[#f7fbff] dark:bg-surface-sunken px-4 py-10 md:px-8">
      <Helmet>
        <title>Plans | Kanthast School for Classes VIII to X</title>
        <meta name="description" content="One-year Kanthast School plans for Classes VIII to X." />
      </Helmet>

      <div className="page-frame">
        <section className="rounded-sheet border border-[#edf1fa] dark:border-line bg-surface p-6 shadow-e5 md:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <Eyebrow>Kanthast School plan</Eyebrow>
              <h1 className="kx-title mt-4 text-3xl md:text-5xl">
                One class. Pay once. Learn all <Accent>year</Accent>
              </h1>
              <p className="mt-3 text-ink-muted">
                A plan opens one class in the Library and Dashboard for one year. Nothing renews by itself.
              </p>
            </div>
            <div className="rounded-card border border-blue-200 dark:border-line-strong bg-blue-50 dark:bg-brand-soft px-5 py-4">
              <p className="text-sm font-semibold text-blue-800 dark:text-brand">Current status</p>
              <p className="mt-1 font-bold text-ink">
                {active ? `${getSchoolClassLabel(accountClass)} · Pro` : "No School class active"}
              </p>
              {active && user.subscriptionValidTill && (
                <p className="mt-1 text-sm text-ink-muted">Until {formatDate(user.subscriptionValidTill)}</p>
              )}
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-ink-subtle">
                {accountClass ? "Your class" : "Select class"}
              </p>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {schoolClassOptions
                  .filter((o) => (accountClass ? o.value === accountClass : PLAN_CLASSES.includes(o.value)))
                  .map((option) => {
                    const current = selectedClass === option.value;
                    return (
                      <motion.button
                        key={option.value}
                        type="button"
                        aria-pressed={current}
                        whileTap={reduce ? undefined : { scale: 0.97 }}
                        onClick={() => !accountClass && selectClass(option.value)}
                        className={`rounded-control border px-4 py-3 text-left transition ${
                          current
                            ? "border-blue-400 bg-blue-50 dark:bg-brand-soft text-blue-900 dark:text-ink shadow-glow-brand"
                            : "border-line bg-surface text-ink-muted hover:border-blue-200 dark:border-line-strong"
                        }`}
                      >
                        <span className="text-xs font-bold uppercase tracking-[0.14em] text-ink-subtle">Class</span>
                        <p className="mt-1 text-lg font-black">{option.label}</p>
                      </motion.button>
                    );
                  })}
              </div>
            </div>

            <TiltCard3D as="aside" className="rounded-card border border-[#edf1fa] dark:border-line bg-surface p-6 text-ink shadow-e3">
              <p className="inline-flex rounded-full bg-[#fff4db] dark:bg-[var(--school-soft)] px-3 py-1 text-sm font-bold text-[#8a5a00] dark:text-[var(--school-ink)]">Annual access</p>
              <h2 className="kx-title mt-3 text-2xl">{classLabel}</h2>
              {catalogClass && (
                <p className="mt-1 text-xs font-semibold text-ink-muted">
                  {catalogClass.lessons} scripted lessons · {catalogClass.chapters} chapters
                </p>
              )}
              {sellable ? (
                <>
                  <p className="kx-title mt-4 text-5xl">{plan?.price || "…"}</p>
                  <p className="mt-3 text-sm leading-6 text-ink-muted">Every subject and chapter of this class, for one year.</p>
                  <button
                    type="button"
                    onClick={buy}
                    disabled={!data?.open || busy}
                    className="btn-primary mt-6 w-full font-bold disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {busy ? "Please wait..." : buttonLabel}
                  </button>
                  {data && !data.open && (
                    <p className="mt-3 text-center text-xs text-ink-subtle">Online payments open soon. Nothing is charged today.</p>
                  )}
                </>
              ) : (
                <p className="mt-4 text-sm leading-6 text-ink-muted">Plans are available for Classes VIII to X.</p>
              )}
              <p role="status" className="mt-3 text-center text-sm font-semibold text-ink">
                {isError ? "Prices could not be loaded. Please refresh." : message}
              </p>
              <Link to="/courses" className="mt-3 block text-center text-sm font-semibold text-brand hover:text-brand-hover">
                Review all classes
              </Link>
            </TiltCard3D>
          </div>
        </section>
      </div>
    </div>
  );
}
