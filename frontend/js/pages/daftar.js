import { initPage } from "../page.js";
import { api } from "../api.js";
import { isLoggedIn, nextFromUrl } from "../auth.js";
import { setLoading } from "../components/button.js";
import { icon } from "../components/icons.js";
import { showFieldErrors, clearOnInput, EMAIL_RE } from "../forms.js";
import { esc } from "../utils.js";

const next = nextFromUrl();
if (isLoggedIn()) location.replace(next);

initPage({ showSearch: false, showLapor: false });

const form = document.getElementById("form");
const notice = document.getElementById("notice");
document.getElementById("to-login").href = `masuk.html?next=${encodeURIComponent(next)}`;
clearOnInput(form);

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const v = Object.fromEntries(new FormData(form));
  const payload = { name: v.name.trim(), nim: v.nim.trim(), email: v.email.trim(), password: v.password };

  const errors = {};
  if (!payload.name) errors.name = "Tulis nama lengkapmu.";
  if (!/^\d{8,15}$/.test(payload.nim)) errors.nim = "NIM berupa 8 sampai 15 digit angka.";
  if (!EMAIL_RE.test(payload.email)) errors.email = "Tulis email dengan @, misalnya nama@student.kampus.ac.id.";
  if (payload.password.length < 8) errors.password = "Kata sandi minimal 8 karakter.";
  if (showFieldErrors(form, errors)) return;

  notice.innerHTML = "";
  const restore = setLoading(form.querySelector("button[type=submit]"), "Mendaftarkan...");
  try {
    await api.auth.register(payload);
    // Flow: Daftar -> form registrasi -> Masuk -> kembali ke halaman sebelumnya
    const params = new URLSearchParams({ registered: "1", email: payload.email, next });
    location.href = `masuk.html?${params}`;
  } catch (err) {
    restore();
    if (err.status === 409) showFieldErrors(form, { email: err.message });
    else notice.innerHTML = `<div class="alert alert-error" role="alert">${icon("alert")}<span>${esc(err.message)}</span></div>`;
  }
});
