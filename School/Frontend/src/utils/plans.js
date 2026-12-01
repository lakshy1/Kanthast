import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "./apiBase";

// Prices come from the server (Backend/services/plans.js), the only place they are written.
export function usePlans() {
  return useQuery({
    queryKey: ["plans"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const response = await apiFetch("/payments/plans");
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.message || "Could not load prices");
      return data;
    },
  });
}
