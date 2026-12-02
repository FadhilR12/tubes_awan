// Komunikasi dengan backend lewat HTTP (fetch), data dikirim dan diterima sebagai JSON.
import { API_BASE_URL, REQUEST_TIMEOUT_MS } from "./config.js";

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status; // 0 = server tidak bisa dihubungi
    this.fields = {};
  }
}

/**
 * Kirim satu request HTTP ke backend.
 * @param {string} path   misalnya "/api/items"
 * @param {{method?: string, body?: any, query?: Record<string, any>}} [opts]
 */
export async function request(path, { method = "GET", body, query } = {}) {
  const url = new URL(API_BASE_URL + path);
  for (const [key, value] of Object.entries(query || {})) {
    if (value !== undefined && value !== "") url.searchParams.set(key, value);
  }

  let res;
  try {
    res = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new ApiError(0, "Tidak bisa terhubung ke server. Periksa koneksi atau coba lagi nanti.");
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error || `Permintaan gagal (${res.status})`);
  return data;
}

/** Ubah path foto dari API ("/uploads/items/x.webp") jadi URL lengkap. */
export function assetUrl(path) {
  if (!path) return "";
  return path.startsWith("http") ? path : API_BASE_URL + path;
}

export const api = {
  items: {
    list: ({ q, page = 1, limit } = {}) => request("/api/items", { query: { q, page, limit } }),
    get: (id) => request(`/api/items/${encodeURIComponent(id)}`),
    create: (item) => request("/api/items", { method: "POST", body: item }),
    update: (id, item) => request(`/api/items/${encodeURIComponent(id)}`, { method: "PUT", body: item }),
    remove: (id) => request(`/api/items/${encodeURIComponent(id)}`, { method: "DELETE" }),
  },
  auth: {
    register: (user) => request("/api/register", { method: "POST", body: user }),
    login: (email, password) => request("/api/login", { method: "POST", body: { email, password } }),
  },
};
