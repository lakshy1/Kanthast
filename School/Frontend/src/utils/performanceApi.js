import { apiRequest } from "./doubtsApi";

export const getActivity = () => apiRequest("/performance/activity");
export const getLeaderboard = (period) => apiRequest(`/performance/leaderboard?period=${encodeURIComponent(period)}`);
