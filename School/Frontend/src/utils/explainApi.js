// API client for the Doubt Explainer: Elena talks a student through a topic they find hard.
import { apiFetch } from "./apiBase";

const authHeaders = () => {
  const token = localStorage.getItem("kanthastSchoolToken");
  return token ? { Authorization: `Bearer ${token}` } : {};
};

async function call(path, { method = "GET", body, timeout } = {}) {
  const r = await apiFetch(`/explain${path}`, {
    method,
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...authHeaders() },
    body: body ? JSON.stringify(body) : undefined,
    signal: timeout ? AbortSignal.timeout(timeout) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.success) throw Object.assign(new Error(data.message || "That did not work. Please try again."), { code: data.code });
  return data;
}

export const getExplainQuota = () => call("/quota");
export const getExplainHistory = () => call("/history");
export const getExplainSession = (id) => call(`/session/${id}`);
export const startExplain = (topic) => call("/session/start", { method: "POST", body: { topic }, timeout: 30000 });
export const endExplain = (id) => call(`/session/${id}/end`, { method: "POST", body: {} });
/** Same shape as submitVivaAnswer, so the voice hook can send either. */
export const sendExplainTurn = (id, { transcript, audio, attemptId }) =>
  call(`/session/${id}/turn`, { method: "POST", body: { text: transcript, audio, attemptId }, timeout: 25000 });
