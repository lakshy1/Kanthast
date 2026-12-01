export const MILESTONES = [3, 7, 14, 30, 50, 100, 200, 365];

/** The milestone to celebrate now: the highest one reached that is above the last one shown. */
export function milestoneToShow(streak, seen) {
  const reached = MILESTONES.filter((m) => m <= streak).at(-1) || 0;
  return reached > seen ? reached : 0;
}
