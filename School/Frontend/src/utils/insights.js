// This week's totals worked out from the server's activity days (dates are India time).
const DAY_MS = 86400000;
const addDays = (day, by) => new Date(Date.parse(`${day}T00:00:00Z`) + by * DAY_MS).toISOString().slice(0, 10);

export const mondayOf = (day) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

/** Points, change against the same days last week, accuracy and a points breakdown. */
export function weekInsights(activity) {
  const empty = { lessons: 0, correct: 0, questions: 0, cards: 0, voice: 0, answers: 0, accepted: 0 };
  if (!activity) return { points: 0, change: 0, accuracy: null, totals: empty, parts: [] };
  const { days, today, pointRules } = activity;
  const monday = mondayOf(today);
  const between = (from, to) => days.filter((d) => d.date >= from && d.date <= to);
  const thisWeek = between(monday, today);
  const lastWeek = between(addDays(monday, -7), addDays(today, -7));
  const sum = (rows, key) => rows.reduce((n, d) => n + (d[key] || 0), 0);
  const totals = Object.fromEntries(Object.keys(empty).map((key) => [key, sum(thisWeek, key)]));
  const points = sum(thisWeek, "points");
  return {
    points,
    change: points - sum(lastWeek, "points"),
    accuracy: totals.questions ? Math.round((totals.correct / totals.questions) * 100) : null,
    totals,
    parts: Object.entries(pointRules).map(([key, rule]) => ({
      key,
      label: rule.label,
      rule: `${rule.points} each, up to ${rule.cap} a day`,
      points: thisWeek.reduce((n, d) => n + Math.min(d[key] || 0, rule.cap) * rule.points, 0),
    })),
  };
}
