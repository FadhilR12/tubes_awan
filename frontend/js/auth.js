// Session (JWT + user) in localStorage, and the safe "?next=" redirect used by Daftar/Masuk.
const TOKEN_KEY = "lf_token";
const USER_KEY = "lf_user";
const FLASH_KEY = "lf_flash";

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage blocked (private mode): the session lasts for this page only */
  }
}

export function getToken() {
  return read(TOKEN_KEY);
}

export function getUser() {
  try {
    return JSON.parse(read(USER_KEY) || "null");
  } catch {
    return null;
  }
}

export function isLoggedIn() {
  return Boolean(getToken());
}

export function setSession(token, user) {
  write(TOKEN_KEY, token);
  write(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  write(TOKEN_KEY, null);
  write(USER_KEY, null);
}

/** A one-time message shown on the next page (e.g. "Selamat datang"). */
export function setFlash(message) {
  try {
    sessionStorage.setItem(FLASH_KEY, message);
  } catch {
    /* ignore */
  }
}
export function takeFlash() {
  try {
    const msg = sessionStorage.getItem(FLASH_KEY);
    sessionStorage.removeItem(FLASH_KEY);
    return msg;
  } catch {
    return null;
  }
}

/** The current page as a relative path ("detail.html?id=TM-8821"). */
export function currentPath() {
  const file = location.pathname.split("/").pop() || "index.html";
  return file + location.search;
}

const PAGES = ["index.html", "cari.html", "detail.html"];

/** Only allow redirects back to our own pages, never to another site or to the auth pages. */
export function safeNext(raw) {
  if (!raw) return "index.html";
  const file = raw.split(/[?#]/)[0];
  return PAGES.includes(file) ? raw : "index.html";
}

export function nextFromUrl() {
  return safeNext(new URLSearchParams(location.search).get("next"));
}
