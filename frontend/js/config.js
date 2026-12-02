// Alamat backend (Go REST API). Ganti DEFAULT_API_BASE saat backend sudah di-host,
// atau override sementara dari console browser:
//   localStorage.setItem("lf_api_base", "https://api.contoh.ac.id")
const DEFAULT_API_BASE = "http://localhost:8080";

function readOverride() {
  try {
    return localStorage.getItem("lf_api_base");
  } catch {
    return null;
  }
}

export const API_BASE_URL = (readOverride() || DEFAULT_API_BASE).replace(/\/+$/, "");

export const PAGE_SIZE = 10;
export const REQUEST_TIMEOUT_MS = 10000;
