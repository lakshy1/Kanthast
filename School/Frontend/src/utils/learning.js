// Learning data shared by the dashboard, the performance page and the app search.
import { SCRIPT_COUNTS } from "../data/schoolCatalog";
import { dayKey, readStudyLog } from "./progress";
import { getSchoolCourseContent } from "./schoolCatalogData";

// India's calendar day, the same one the server counts streaks in (a UTC day would flip at 5:30 am).
export const istDay = (now = Date.now()) => new Date(now + 5.5 * 3600000).toISOString().slice(0, 10);

// Offline fallback only: the server's streak (all activity) wins whenever it is loaded.
// A streak only counts if the last day is today or yesterday; VideoPage writes it but never decays it.
export function getStreak() {
  try {
    const streak = JSON.parse(localStorage.getItem("kanthastSchoolStreak") || "{}");
    if (streak.lastDate !== istDay() && streak.lastDate !== istDay(Date.now() - 86400000)) return 0;
    return streak.count || 0;
  } catch {
    return 0;
  }
}

export function readWatched() {
  try {
    return JSON.parse(localStorage.getItem("kanthastSchoolWatched") || "{}") || {};
  } catch {
    return {};
  }
}

// Pointers saved before VideoPage renamed its meta to durationLabel carry the
// display duration ("10:51") in `duration`; normalise both forms.
export function toSeconds(value) {
  if (Number.isFinite(value)) return value;
  if (typeof value !== "string" || !value.trim()) return 0;
  return value.split(":").reduce((total, part) => total * 60 + (Number(part) || 0), 0);
}

// Subjects with their chapters and lessons for the selected class. Only lessons with a
// video count as watchable; the rest are scripted and in production.
export function buildSchoolSubjects(classValue) {
  return (getSchoolCourseContent(classValue).subjects || []).map((subject) => {
    const lessons = subject.chapters.flatMap((chapter) =>
      chapter.videos.map((v) => ({
        videoId: v._id,
        title: v.name,
        duration: v.duration || "",
        hasVideo: Boolean(v.videoLink),
        subjectId: subject._id,
        chapterId: chapter._id,
        subject: subject.name,
        chapter: chapter.name,
      }))
    );
    const real = SCRIPT_COUNTS[classValue]?.[subject.name];
    const videos = lessons.filter((l) => l.hasVideo);
    return {
      name: subject.name,
      subjectId: subject._id,
      videos,
      chapterCount: real?.chapters ?? subject.chapters.length,
      lessonCount: real?.lessons ?? lessons.length,
    };
  });
}

export const lessonHref = (l) => {
  const params = new URLSearchParams({ module: l.subject, section: l.chapter, title: l.title, duration: l.duration });
  params.set("subjectId", l.subjectId);
  params.set("chapterId", l.chapterId);
  params.set("videoId", l.videoId);
  return `/video?${params.toString()}`;
};

// Rebuild the /video query string the resume pointer was saved from.
export function resumeHref(target) {
  const params = new URLSearchParams();
  const duration = target.durationLabel || (typeof target.duration === "string" ? target.duration : "");
  const fields = { ...target, duration };
  for (const key of ["module", "section", "title", "duration", "subjectId", "chapterId", "videoId"]) {
    if (fields[key]) params.set(key, fields[key]);
  }
  return `/video?${params.toString()}`;
}

/** Watched share across every lesson that has a video. A chapter is done when all of its videos are. */
export function summarize(subjects, watched) {
  const videos = subjects.flatMap((s) => s.videos);
  const done = videos.filter((l) => watched[l.videoId]).length;
  const chapters = new Map();
  for (const l of videos) {
    const key = `${l.subjectId}/${l.chapterId}`;
    chapters.set(key, (chapters.get(key) ?? true) && Boolean(watched[l.videoId]));
  }
  return {
    videos,
    done,
    percent: videos.length ? Math.round((done / videos.length) * 100) : 0,
    chaptersDone: [...chapters.values()].filter(Boolean).length,
    chapterTotal: chapters.size,
  };
}

/** Monday to Sunday of this week (weeksAgo = 0) or an earlier one, with seconds studied. */
export function studyWeek(weeksAgo = 0, now = new Date(), log = readStudyLog()) {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) - weeksAgo * 7);
  return ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label, i) => {
    const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    return { label, seconds: log[dayKey(date)] || 0, today: dayKey(date) === dayKey(now) };
  });
}

export function formatStudy(seconds) {
  const minutes = Math.floor(seconds / 60);
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m` : `${minutes}m`;
}
