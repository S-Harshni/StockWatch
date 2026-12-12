// The one place the frontend learns where the backend lives. Set
// VITE_API_BASE_URL at build time (see .env.example / vercel.json docs);
// it falls back to the local uvicorn default for `npm run dev`.
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000").replace(/\/+$/, "");

// How often the backend poller refreshes quotes (POLL_INTERVAL_SECONDS in
// backend/app/config.py). Sparkline points are this far apart.
export const BACKEND_POLL_INTERVAL_MS = 30_000;

// How often the UI re-reads the backend's in-memory cache. Cheap (no
// upstream call), but kept modest so a free-tier backend isn't hammered.
export const UI_POLL_INTERVAL_MS = 5_000;

export function apiUrl(path) {
  return `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

/** fetch() against the API, adding the bearer token when given. */
export function apiFetch(path, { token, headers, ...options } = {}) {
  return fetch(apiUrl(path), {
    ...options,
    headers: {
      ...(headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
}

/** Pull a readable message out of a FastAPI error body. */
export async function errorMessage(res, fallback) {
  const body = await res.json().catch(() => ({}));
  if (Array.isArray(body.detail)) return body.detail[0]?.msg?.replace(/^Value error, /, "") || fallback;
  return body.detail || fallback;
}

export const CONNECTION_ERROR = `Can't reach the StockWatch API at ${API_BASE_URL}. If it's a free-tier host it may be waking up; try again in a minute.`;
