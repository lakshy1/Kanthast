import { Helmet } from "react-helmet-async";
// eslint-disable-next-line no-unused-vars
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { SITE_URL } from "../utils/seo";
import { Eyebrow, Accent } from "../components/ui/Brandmarks";
import { FaArrowRight, FaGraduationCap } from "react-icons/fa6";
import TiltCard3D from "../components/home/TiltCard3D";
import SCHOOL_CATALOG from "../data/schoolCatalog";
import { usePlans } from "../utils/plans";

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] },
  },
};

const stagger = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.05,
    },
  },
};

export default function Courses() {
  const navigate = useNavigate();
  const price = usePlans().data?.plans?.[0]?.price || "…";
  const features = [
    "Classes VIII to X now, I to VII planned",
    "Subject filters with chapter-wise topics",
    "Notes and video actions for every topic",
    "Progress dashboard for every learner",
  ];

  return (
    <div className="min-h-screen overflow-x-hidden text-ink">
      <Helmet>
        <title>Courses for Classes VIII to X | Kanthast School</title>
        <meta
          name="description"
          content="Explore Kanthast School class-wise learning plans for Classes VIII to X with visual lessons and progress tracking. Classes I to VII are planned."
        />
        <link rel="canonical" href={`${SITE_URL}/courses`} />
      </Helmet>

      <section>
        <div className="site-container grid gap-10 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-20">
          <motion.div variants={stagger} initial="hidden" animate="show">
            <motion.div variants={fadeUp}>
              <Eyebrow icon={FaGraduationCap}>Kanthast School Courses</Eyebrow>
            </motion.div>
            <motion.h1 variants={fadeUp} className="kx-title kx-page-title mt-5">
              One visual learning plan for Classes <Accent>VIII to X</Accent>
            </motion.h1>
            <motion.p variants={fadeUp} className="mt-5 text-lg leading-8 text-ink-muted">
              Choose the student's class, unlock the annual course, and let them learn with visual chapters,
              checkpoints and a dashboard that keeps progress visible.
            </motion.p>
            <motion.div variants={fadeUp} className="mt-7 flex flex-wrap gap-3">
              {features.map((item) => (
                <span key={item} className="rounded-full bg-brand-soft px-4 py-2 text-sm font-semibold text-brand">
                  {item}
                </span>
              ))}
            </motion.div>
          </motion.div>

          <motion.div variants={fadeUp} initial="hidden" animate="show">
            <TiltCard3D
              as="div"
              className="rounded-sheet border border-[#edf1fa] dark:border-line bg-surface p-7 text-ink shadow-e5"
            >
              <p className="inline-flex rounded-full bg-[#fff4db] dark:bg-[var(--school-soft)] px-3 py-1 text-sm font-bold text-[#8a5a00] dark:text-[var(--school-ink)]">Annual access</p>
              <div className="mt-4 flex items-end gap-3">
                <span className="kx-title text-5xl">{price}</span>
                <span className="pb-2 text-ink-muted">per class</span>
              </div>
              <p className="mt-4 text-ink-muted">
                Use the class selector in the Library to switch the school catalogue. A subscription unlocks the chosen class in the Library and Dashboard.
              </p>
              <button
                type="button"
                onClick={() => navigate("/library")}
                className="bh-btn bh-btn-primary mt-6 w-full"
              >
                Open the School Library
                <FaArrowRight aria-hidden="true" className="text-[0.8em]" />
              </button>
            </TiltCard3D>
          </motion.div>
        </div>

        <div className="site-container pb-16">
          <div className="grid gap-4 md:grid-cols-3">
            {SCHOOL_CATALOG.classes.map((cls) => (
              <div key={cls.id} className="rounded-card border border-line bg-surface p-6 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--school-ink)]">{cls.name}</p>
                <p className="mt-2 text-2xl font-bold tabular-nums text-ink">{cls.lessons} lessons</p>
                <p className="text-sm text-ink-muted">{cls.chapters} NCERT chapters</p>
                <p className="mt-3 text-xs leading-relaxed text-ink-muted">{cls.subjects.join(" · ")}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
