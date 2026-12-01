import { useEffect, useState } from "react";
// eslint-disable-next-line no-unused-vars -- used as <motion.*> in JSX
import { motion } from "framer-motion";
import { FaCheck, FaFire } from "react-icons/fa6";
import Modal from "../ui/Modal";
import { Button } from "../ui";
import { studyWeek } from "../../utils/learning";
import { haptic } from "../../native";
import { milestoneToShow } from "../../utils/streak";

const SEEN_KEY = "kanthastSchoolStreakSeen";

function readSeen() {
  try {
    return Number(localStorage.getItem(SEEN_KEY)) || 0;
  } catch {
    return 0;
  }
}
function storeSeen(value) {
  try {
    localStorage.setItem(SEEN_KEY, String(value));
  } catch {
    /* private mode: it may show again */
  }
}

/** A full moment, shown once, when a streak reaches a milestone. Skippable, and never a reproach when it breaks. */
export default function StreakMoment({ streak, log }) {
  const [seen, setSeen] = useState(readSeen);
  // A broken streak may earn its milestones again.
  const broken = streak < seen;
  const milestone = milestoneToShow(streak, broken ? 0 : seen);

  useEffect(() => {
    if (broken) storeSeen(0);
    if (milestone) haptic("success");
  }, [broken, milestone]);

  const close = () => {
    storeSeen(milestone);
    setSeen(milestone);
  };

  return (
    <Modal open={Boolean(milestone)} onClose={close} title="Streak milestone" size="sm">
      <div className="streak">
        <div className="streak-confetti" aria-hidden="true">
          {Array.from({ length: 18 }, (_, i) => <i key={i} style={{ "--i": i }} />)}
        </div>
        <motion.div initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 380, damping: 18, delay: 0.1 }}>
          <FaFire aria-hidden="true" />
          <b>{streak}</b>
        </motion.div>
        <p>{streak} days in a row. That is how learning sticks.</p>
        <ol aria-label="This week">
          {studyWeek(0, new Date(), log).map((day, i) => (
            <motion.li key={day.label} className={day.seconds ? "is-done" : ""} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.25 + i * 0.05 }}>
              <i>{day.seconds ? <FaCheck aria-hidden="true" /> : null}</i>
              <span>{day.label.charAt(0)}</span>
              <em className="sr-only">{day.label}: {day.seconds ? "studied" : "not yet"}</em>
            </motion.li>
          ))}
        </ol>
        <Button fullWidth onClick={close}>Keep going</Button>
      </div>
    </Modal>
  );
}
