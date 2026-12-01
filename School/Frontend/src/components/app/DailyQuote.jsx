import { useEffect, useState } from "react";
import { FaArrowRight, FaChevronLeft, FaChevronRight, FaQuoteLeft } from "react-icons/fa6";
import Modal from "../ui/Modal";
import { dayNumber, quoteFor } from "../../data/dailyQuotes";

// Past notes can be re-read for a week; tomorrow's stays a surprise.
const DAYS_BACK = 6;

// Today's day number, moving on at midnight even if the tab stays open (or the laptop slept through it).
function useToday() {
  const [today, setToday] = useState(dayNumber);
  useEffect(() => {
    const check = () => setToday(dayNumber());
    const timer = setInterval(check, 60 * 1000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return today;
}

const dateLabel = (day) =>
  new Date(day * 86400000).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "UTC" });

/** The dashboard's daily quote. Selecting it opens the note that goes with it; nothing else is loaded. */
export default function DailyQuote() {
  const today = useToday();
  const [open, setOpen] = useState(false);
  const [back, setBack] = useState(0);
  const card = quoteFor(today);
  const day = today - back;
  const reading = quoteFor(day);

  return (
    <>
      <button
        type="button"
        className="dash-quote"
        aria-haspopup="dialog"
        onClick={() => {
          setBack(0);
          setOpen(true);
        }}
      >
        <img src={`${import.meta.env.BASE_URL}app-art/summit.webp`} alt="" />
        <small><FaQuoteLeft aria-hidden="true" /> Today’s thought</small>
        {/* keyed so a new day fades in */}
        <q key={today}>{card.quote}</q>
        <span>
          <em>{card.author}</em>
          <b>Read <FaArrowRight aria-hidden="true" /></b>
        </span>
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title={reading.title} description={back ? dateLabel(day) : `Today, ${dateLabel(day)}`}>
        <article className="quote-note">
          <blockquote>
            <p>{reading.quote}</p>
            <footer><strong>{reading.author}</strong> · {reading.source}</footer>
          </blockquote>
          {reading.note.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          <aside>
            <strong>Try this today</strong>
            {reading.action}
          </aside>
          <nav aria-label="Other days">
            <button type="button" className="kb-btn" disabled={back >= DAYS_BACK} onClick={() => setBack((n) => n + 1)}>
              <FaChevronLeft aria-hidden="true" /> Day before
            </button>
            <button type="button" className="kb-btn" disabled={back === 0} onClick={() => setBack((n) => n - 1)}>
              Day after <FaChevronRight aria-hidden="true" />
            </button>
          </nav>
        </article>
      </Modal>
    </>
  );
}
