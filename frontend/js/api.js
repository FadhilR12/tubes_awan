// HTTP client for the backend REST API (JSON over HTTP, fetch).
import { API_BASE_URL, REQUEST_TIMEOUT_MS } from "./config.js";
import { getToken, clearSession } from "./auth.js";

export class ApiError extends Error {
  constructor(status, message, fields = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status; // 0 = network error / timeout
    this.fields = fields; // per-field validation messages from the server
  }
}

/**
 * Send one HTTP request to the API.
 * @param {string} path  e.g. "/api/items"
 * @param {{method?: string, body?: any, query?: Record<string, any>, signal?: AbortSignal}} [opts]
 */
export async function request(path, { method = "GET", body, query, signal } = {}) {
  const url = new URL(API_BASE_URL + path);
  for (const [key, value] of Object.entries(query || {})) {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, value);
  }

  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), REQUEST_TIMEOUT_MS);
  signal?.addEventListener("abort", () => timeout.abort(), { once: true });

  let res;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: timeout.signal,
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new ApiError(0, "Tidak bisa terhubung ke server. Periksa koneksi atau coba lagi nanti.");
  } finally {
    clearTimeout(timer);
  }

  let data = null;
  if (res.status !== 204) {
    try {
      data = await res.json();
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    if (res.status === 401 && token) clearSession(); // token expired or invalid
    throw new ApiError(res.status, data?.error || `Permintaan gagal (${res.status})`, data?.fields || {});
  }
  return data;
}

/** Turn a path the API returns ("/uploads/items/x.webp") into a full URL. */
export function assetUrl(path) {
  if (!path) return "";
  return /^https?:\/\//.test(path) ? path : API_BASE_URL + path;
}

export const api = {
  items: {
    list: ({ q, category, page = 1, limit } = {}, signal) =>
      request("/api/items", { query: { q, category, page, limit }, signal }),
    get: (id, signal) => request(`/api/items/${encodeURIComponent(id)}`, { signal }),
    claim: (id, ciri) => request(`/api/items/${encodeURIComponent(id)}/claims`, { method: "POST", body: { ciri } }),
  },
  auth: {
    register: (payload) => request("/api/auth/register", { method: "POST", body: payload }),
    login: (email, password) => request("/api/auth/login", { method: "POST", body: { email, password } }),
    me: () => request("/api/auth/me"),
  },
};
