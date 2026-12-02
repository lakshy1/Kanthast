import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { getActivity } from "./performanceApi";
import { getStreak } from "./learning";
import { readStudyLog } from "./progress";

/**
 * The student's activity from the server, topped up with what this browser saw, so the dashboard
 * and the performance page always agree. Works from the browser's numbers when the server cannot be reached.
 */
export default function useStudyData() {
  const token = localStorage.getItem("kanthastSchoolToken") || "";
  const query = useQuery({
    queryKey: ["activity", token],
    queryFn: getActivity,
    enabled: Boolean(token),
    staleTime: 60 * 1000,
    refetchOnMount: "always",
  });
  const activity = query.data;

  const log = useMemo(() => {
    const merged = { ...readStudyLog() };
    for (const day of activity?.days || []) merged[day.date] = Math.max(merged[day.date] || 0, day.seconds);
    return merged;
  }, [activity]);

  return {
    activity,
    log,
    // The server counts every kind of study; the browser copy only covers watching and can be a stale or another account's.
    streak: activity ? activity.streak?.current || 0 : getStreak(),
    isLoading: query.isLoading,
    error: query.error,
    retry: query.refetch,
  };
}
