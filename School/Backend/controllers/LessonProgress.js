import LessonProgress from "../models/LessonProgress.js";

const MAX_ITEMS = 500;
const META_KEYS = ["title", "module", "section", "subjectId", "chapterId", "durationLabel"];
const num = (v) => (Number.isFinite(v) && v >= 0 ? Math.min(v, 86_400) : 0);

/** One incoming row made safe, or null when it is not a lesson. */
export function cleanItem(raw, now = Date.now()) {
  const videoId = typeof raw?.videoId === "string" ? raw.videoId.trim() : "";
  if (!/^[\w-]{1,80}$/.test(videoId)) return null;
  const meta = {};
  for (const key of META_KEYS) if (typeof raw.meta?.[key] === "string") meta[key] = raw.meta[key].slice(0, 200);
  // A clock set in the future must not win every later write.
  const stamp = Number.isFinite(raw.updatedAt) ? Math.min(Math.max(raw.updatedAt, 0), now) : 0;
  return { videoId, seconds: num(raw.seconds), duration: num(raw.duration), watched: raw.watched === true, meta, updatedAt: new Date(stamp) };
}

/**
 * Takes the student's changes (the newest write per lecture wins) and returns every lecture's progress.
 * One endpoint serves both a single save and the first upload of a browser's older progress.
 */
export const syncProgress = async (req, res) => {
  try {
    const raw = Array.isArray(req.body?.items) ? req.body.items.slice(0, MAX_ITEMS) : [];
    const items = raw.map((item) => cleanItem(item)).filter(Boolean);
    if (items.length) {
      await LessonProgress.bulkWrite(
        items.map(({ videoId, ...rest }) => ({
          // Matching on the stored time makes an older write a no-op; a brand-new row is inserted.
          updateOne: {
            filter: { user: req.user._id, videoId, updatedAt: { $lt: rest.updatedAt } },
            update: { $set: rest },
            upsert: false,
          },
        })).concat(
          items.map(({ videoId, ...rest }) => ({
            updateOne: { filter: { user: req.user._id, videoId }, update: { $setOnInsert: rest }, upsert: true },
          }))
        ),
        { ordered: true }
      );
    }
    const rows = await LessonProgress.find({ user: req.user._id }).limit(5000).lean();
    return res.status(200).json({
      success: true,
      items: rows.map((r) => ({
        videoId: r.videoId, seconds: r.seconds, duration: r.duration, watched: r.watched,
        meta: r.meta || {}, updatedAt: new Date(r.updatedAt).getTime(),
      })),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
