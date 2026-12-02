// Small helpers shared by the components and pages.

const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Escape text before putting it into HTML. Every value from the API goes through this. */
export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ESC[c]);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const MONTHS_LONG = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

/** "2026-11-12" -> "12 Nov 2026" (or "12 November 2026" with long = true). */
export function formatDate(iso, long = false) {
  const [y, m, d] = String(iso).split("-").map(Number);
  if (!y || !m || !d) return esc(iso);
  return `${String(d).padStart(2, "0")} ${(long ? MONTHS_LONG : MONTHS)[m - 1]} ${y}`;
}

export function qs(selector, root = document) {
  return root.querySelector(selector);
}
