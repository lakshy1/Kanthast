import { useQuery } from "@tanstack/react-query";
import { hydrateProgress } from "./progress";

const userId = () => {
  try {
    return JSON.parse(localStorage.getItem("kanthastSchoolUser") || "{}")?._id || "";
  } catch {
    return "";
  }
};

export const lessonProgressQuery = () => ({
  queryKey: ["lessonProgress", userId()],
  queryFn: hydrateProgress,
  staleTime: 60 * 1000,
  meta: { persist: false }, // the browser's own copy (localStorage) is already the saved one
});

/** Brings this account's lecture progress from the server. Returns a number that changes when it arrives, so screens re-read it. */
export default function useLessonProgress() {
  return useQuery({ ...lessonProgressQuery(), enabled: Boolean(userId()), refetchOnMount: "always" }).data;
}
