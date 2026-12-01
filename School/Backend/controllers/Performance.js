import User from "../models/User.js";
import ParentConsent from "../models/ParentConsent.js";
import { isValidName } from "../services/doubtModeration.js";
import { istDay } from "../services/doubtQuota.js";
import {
  PERIODS, POINTS, actionsFor, dailyActivity, ownActivity, periodStart, pointsFor, rank, streaks, summarise,
} from "../services/activity.js";

// shortcut: one list, cut at this many rows; page through it when a class outgrows it.
const MAX_ROWS = 500;

const serverError = (res, error) => res.status(500).json({ success: false, message: error.message });
const activeDaysOf = (days) => [...(days || [])].filter(([, counts]) => actionsFor(counts)).map(([day]) => day);

/** The signed-in student's own year of activity. */
export const getActivity = async (req, res) => {
  try {
    const { days, hours } = await ownActivity(req.user._id);
    const today = istDay();
    return res.status(200).json({
      success: true,
      today,
      days: [...days]
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([date, counts]) => ({ date, ...counts, points: pointsFor(counts), actions: actionsFor(counts) })),
      hours,
      streak: streaks(activeDaysOf(days), today),
      pointRules: POINTS,
    });
  } catch (error) {
    return serverError(res, error);
  }
};

/**
 * Who appears: students of the class who chose to join, whose parent has approved, and who have not
 * made their profile private. Classmates get a first name and study totals, nothing else.
 */
export async function boardMembers(schoolClass) {
  const joined = await User.find({
    accountType: "Student",
    schoolClass,
    "settings.leaderboardVisible": true,
    "settings.profileVisibility": { $ne: "private" },
  })
    .select("firstName")
    .lean();
  const approved = new Set(
    (await ParentConsent.distinct("user", { user: { $in: joined.map((u) => u._id) }, status: "approved" })).map(String)
  );
  return joined.filter((u) => approved.has(String(u._id)));
}

export const getLeaderboard = async (req, res) => {
  try {
    const period = PERIODS.includes(req.query.period) ? req.query.period : "week";
    const { schoolClass } = req.user;
    const [members, classSize] = await Promise.all([
      boardMembers(schoolClass),
      User.countDocuments({ accountType: "Student", schoolClass }),
    ]);
    const me = String(req.user._id);
    const joined = members.some((u) => String(u._id) === me);
    // The viewer always sees their own numbers, joined or not.
    const everyone = joined ? members : [...members, { _id: req.user._id, firstName: req.user.firstName }];
    const activity = await dailyActivity(everyone.map((u) => u._id));
    const today = istDay();
    const from = periodStart(period, today);

    const row = (user) => {
      const days = activity.get(String(user._id));
      const { points, activeDays, totals } = summarise(days, from, today);
      return {
        id: String(user._id),
        // Names saved before the name rules existed are not shown.
        name: isValidName(user.firstName) ? user.firstName.trim() : "A classmate",
        points,
        activeDays,
        streak: streaks(activeDaysOf(days), today).current,
        totals,
        isYou: String(user._id) === me,
      };
    };

    const rows = rank(everyone.map(row));
    const you = rows.find((r) => r.isYou);
    // Someone who has not joined is shown where they would be, to themselves only.
    const listed = joined ? rows : rank(rows.filter((r) => !r.isYou));
    const ahead = listed.filter((r) => !r.isYou && r.points > you.points);
    return res.status(200).json({
      success: true,
      period,
      from,
      today,
      schoolClass,
      joined,
      hidden: req.user.settings?.profileVisibility === "private",
      classSize,
      onBoard: members.length,
      you: { ...you, rank: you.points > 0 ? ahead.length + 1 : null, toPass: ahead.length ? ahead.at(-1).points - you.points + 1 : 0 },
      rows: listed.slice(0, MAX_ROWS),
      pointRules: POINTS,
    });
  } catch (error) {
    return serverError(res, error);
  }
};
