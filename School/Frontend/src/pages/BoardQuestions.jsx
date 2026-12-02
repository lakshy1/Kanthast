// Board questions: for every chapter, the questions CBSE has actually set in board and sample papers, by marks,
// with how often each was asked and a model answer the student can reveal.
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { FiChevronDown, FiExternalLink, FiEye, FiEyeOff, FiRepeat } from "react-icons/fi";
import PageHeader from "../components/app/PageHeader";
import Dropdown from "../components/app/Dropdown";
import { getSchoolClassLabel, getSchoolSubjectsForClass, getSelectedSchoolClass } from "../utils/schoolCatalogData";
import { hasBoardQuestions, loadBoardQuestions } from "../utils/boardQuestions";
import "../styles/board-questions.css";

const TYPE_LABEL = { mcq: "MCQ", "assertion-reason": "Assertion–Reason", "very-short": "Very short", short: "Short answer", long: "Long answer", "case-based": "Case-based", map: "Map", extract: "Extract-based" };
const SORTS = [{ value: "asked", label: "Most asked" }, { value: "recent", label: "Most recent" }];
// Sets 1, 2 and 3 of one paper repeat the same questions, so "asked" counts separate exams (kind and year), not sets.
const examsOf = (item, sources) => new Set(item.sources.map((id) => sources.get(id)).filter(Boolean).map((s) => `${s.kind} ${s.year}`)).size;

function Question({ item, sources, number, allOpen }) {
  const [open, setOpen] = useState(allOpen);
  const from = item.sources.map((id) => sources.get(id)).filter(Boolean);
  const years = [...new Set(from.map((s) => (s.kind === "sqp" ? `SQP ${s.year}` : s.kind === "exemplar" ? "Exemplar" : s.kind === "ncert" ? "NCERT" : s.kind === "compartment" ? `${s.year} Comp.` : String(s.year))))];
  const asked = examsOf(item, sources);
  return (
    <li className="bq-card">
      <header>
        <span className={`bq-marks is-m${item.marks}`}>{item.marks} {item.marks === 1 ? "mark" : "marks"}</span>
        <span className="bq-type">{TYPE_LABEL[item.type] || item.type}</span>
        {asked > 1 && <span className="bq-asked" title={`Appeared in ${asked} separate official exams or papers`}><FiRepeat aria-hidden="true" /> Asked {asked}×</span>}
        <span className="bq-years">{years.join(" · ")}</span>
      </header>
      <p className="bq-q"><b>Q{number}.</b> {item.q}</p>
      {item.options && <ol className="bq-options">{item.options.map((option) => <li key={option}>{option}</li>)}</ol>}
      <button type="button" className="bq-reveal" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Hide answer" : "Show answer"} <FiChevronDown aria-hidden="true" />
      </button>
      {open && (
        <div className="bq-answer">
          <p>{item.answer}</p>
          <small>
            From:{" "}
            {from.map((s, i) => (
              <span key={s.id}>{i ? ", " : ""}<a href={s.url} target="_blank" rel="noreferrer">{s.label}<FiExternalLink aria-hidden="true" /></a></span>
            ))}
          </small>
        </div>
      )}
    </li>
  );
}

export default function BoardQuestions() {
  const [params, setParams] = useSearchParams();
  const schoolClass = params.get("class") || getSelectedSchoolClass();
  const subjects = getSchoolSubjectsForClass(schoolClass).filter((s) => hasBoardQuestions(schoolClass, s.name));
  const subject = subjects.some((s) => s.name === params.get("subject")) ? params.get("subject") : subjects[0]?.name || "";
  const chapterNo = Number(params.get("chapter")) || 0;
  const [bank, setBank] = useState(null);
  const [marks, setMarks] = useState(0);
  const [sort, setSort] = useState("asked");
  const [allOpen, setAllOpen] = useState(false);
  const listRef = useRef(null);

  useEffect(() => {
    let live = true;
    if (subject) loadBoardQuestions(schoolClass, subject).then((data) => { if (live) setBank(data); });
    return () => { live = false; };
  }, [schoolClass, subject]);

  // keep the chosen chapter visible in the long chapter list, without scrolling the page
  useEffect(() => {
    const list = listRef.current;
    const current = list?.querySelector("[aria-current]");
    if (list && current && (current.offsetTop < list.scrollTop || current.offsetTop + current.offsetHeight > list.scrollTop + list.clientHeight)) {
      list.scrollTop = current.offsetTop - list.clientHeight / 2;
    }
  }, [chapterNo, bank]);

  const set = (next) => setParams({ ...Object.fromEntries(params), ...next }, { replace: true });
  const shown = bank?.subject === subject ? bank : null;
  const chapters = shown?.chapters || [];
  const chapter = chapters.find((c) => c.no === chapterNo) || chapters.find((c) => c.questions.length) || chapters[0];
  const sources = useMemo(() => new Map((shown?.sources || []).map((s) => [s.id, s])), [shown]);
  const latest = (item) => Math.max(0, ...item.sources.map((id) => sources.get(id)?.year || 0));
  const all = chapter?.questions || [];
  const present = [1, 2, 3, 4, 5, 6].filter((m) => all.some((q) => q.marks === m));
  // "Most asked" only means something where questions repeat across exams (not in class 9 and 8 banks)
  const repeats = all.some((q) => examsOf(q, sources) > 1);
  const order = repeats ? sort : "recent";
  const list = all
    .filter((q) => !marks || q.marks === marks)
    .sort((a, b) => (order === "asked" ? examsOf(b, sources) - examsOf(a, sources) || latest(b) - latest(a) : latest(b) - latest(a) || examsOf(b, sources) - examsOf(a, sources)));

  return (
    <>
      <Helmet>
        <title>Board questions | Kanthast School</title>
        <meta name="robots" content="noindex, follow" />
      </Helmet>
      <div className="dash bq">
        <PageHeader title="Board" accent="questions." subtitle={`${getSchoolClassLabel(schoolClass)} · ${String(schoolClass) === "10" ? "Questions CBSE has set in board and sample papers" : "Board-style questions from NCERT, Exemplar and CBSE practice material"}, chapter by chapter.`}>
          {subjects.length > 0 && (
            <Dropdown label="Subject" value={subject} options={subjects.map((s) => ({ value: s.name, label: s.name }))} onChange={(next) => { setMarks(0); set({ subject: next, chapter: "" }); }} />
          )}
        </PageHeader>

        {!subjects.length ? (
          <section className="kb-card bq-empty"><h2>Coming soon</h2><p>Board questions for {getSchoolClassLabel(schoolClass)} are being added.</p></section>
        ) : !shown ? (
          <section className="kb-card bq-empty" aria-busy="true"><p>Loading questions…</p></section>
        ) : (
          <div className="bq-layout">
            <nav className="kb-card bq-chapters" aria-label="Chapters">
              <div className="bq-chapter-pick">
                <Dropdown label="Chapter" value={chapter?.no} options={chapters.map((c) => ({ value: c.no, label: `${c.no}. ${c.title}`, hint: `${c.questions.length} questions` }))} onChange={(no) => { setMarks(0); set({ chapter: String(no) }); }} />
              </div>
              <ol ref={listRef}>
                {chapters.map((c) => (
                  <li key={c.no}>
                    <button type="button" aria-current={c.no === chapter?.no ? "true" : undefined} onClick={() => { setMarks(0); set({ chapter: String(c.no) }); }}>
                      <i>{c.no}</i><span>{c.title}</span><small>{c.questions.length || "—"}</small>
                    </button>
                  </li>
                ))}
              </ol>
            </nav>

            <section className="bq-main" aria-labelledby="bq-title">
              <header className="bq-head">
                <h2 id="bq-title">{chapter?.title}</h2>
                <div className="bq-filters">
                  <div className="bq-marks-filter" role="group" aria-label="Filter by marks" data-liquid="">
                    {[0, ...present].map((m) => (
                      <button key={m} type="button" aria-pressed={marks === m} onClick={() => setMarks(m)}>{m ? `${m}M` : "All"}</button>
                    ))}
                  </div>
                  {repeats && <Dropdown label="Sort" value={sort} options={SORTS} onChange={setSort} />}
                  <button type="button" className="bq-all" aria-pressed={allOpen} onClick={() => setAllOpen(!allOpen)}>
                    {allOpen ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />} {allOpen ? "Hide answers" : "Show answers"}
                  </button>
                </div>
              </header>
              {list.length ? (
                <ol className="bq-list">
                  {list.map((item, i) => <Question key={`${item.id}-${allOpen}`} item={item} sources={sources} number={i + 1} allOpen={allOpen} />)}
                </ol>
              ) : (
                <p className="kb-card bq-empty">No official board questions for this chapter yet.</p>
              )}
            </section>
          </div>
        )}
      </div>
    </>
  );
}
