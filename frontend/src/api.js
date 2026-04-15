// In production, the frontend is served by the backend, so we use a relative path.
// In local dev (vite dev server on :5174), point VITE_API_BASE at http://localhost:8001/api.
const BASE = import.meta.env.VITE_API_BASE || "/api";

async function req(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  getRuns: () => req("GET", "/runs"),
  createRun: (topic, language) => req("POST", "/runs", { topic, language }),
  getRun: (id) => req("GET", `/runs/${id}`),
  proposeKeywords: (id) => req("POST", `/runs/${id}/propose-keywords`),
  updateKeyword: (id, data) => req("PATCH", `/keywords/${id}`, data),
  addKeyword: (runId, keyword) => req("POST", `/runs/${runId}/keywords`, { keyword }),
  deleteKeyword: (id) => req("DELETE", `/keywords/${id}`),
  findUrls: (id) => req("POST", `/runs/${id}/find-urls`),
  exportUrl: (id) => `${BASE}/runs/${id}/export`,
};
