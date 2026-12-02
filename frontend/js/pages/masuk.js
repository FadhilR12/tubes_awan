import { initPage } from "../page.js";
import { api } from "../api.js";
import { isLoggedIn, nextFromUrl, setSession, setFlash } from "../auth.js";
import { setLoading } from "../components/button.js";
import { icon } from "../components/icons.js";
import { showFieldErrors, clearOnInput, EMAIL_RE } from "../forms.js";
import { LAPOR_SOON } from "../components/navbar.js";
import { esc } from "../utils.js";

const params = new URLSearchParams(location.search);
const next = nextFromUrl();
const intent = params.get("intent");
if (isLoggedIn()) location.replace(next);

initPage({ showSearch: false, showLapor: false });

const form = document.getElementById("form");
const notice = document.getElementById("notice");
document.getElementById("to-register").href = `daftar.html?next=${encodeURIComponent(next)}`;
clearOnInput(form);

if (params.get("registered")) {
  notice.innerHTML = `<div class="alert alert-success" role="status">${icon("check")}<span>Akun berhasil dibuat. Masuk untuk melanjutkan.</span></div>`;
  form.elements.email.value = params.get("email") || "";
  form.elements.password.focus();
} else if (intent === "lapor") {
  notice.innerHTML = `<div class="alert alert-info">${icon("info")}<span>Masuk dulu untuk melaporkan barang.</span></div>`;
} else if (next !== "index.html") {
  notice.innerHTML = `<div class="alert alert-info">${icon("info")}<span>Masuk untuk kembali ke halaman sebelumnya.</span></div>`;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = form.elements.email.value.trim();
  const password = form.elements.password.value;
  const errors = {};
  if (!EMAIL_RE.test(email)) errors.email = "Tulis email dengan @, misalnya nama@student.kampus.ac.id.";
  if (!password) errors.password = "Tulis kata sandimu.";
  if (showFieldErrors(form, errors)) return;

  const restore = setLoading(form.querySelector("button[type=submit]"), "Masuk...");
  try {
    const { user } = await api.auth.login(email, password);
    setSession(user);
    setFlash(intent === "lapor" ? LAPOR_SOON : `Selamat datang, ${user.name.split(" ")[0]}!`);
    location.href = next; // kembali ke halaman sebelumnya
  } catch (err) {
    restore();
    notice.innerHTML = `<div class="alert alert-error" role="alert">${icon("alert")}<span>${esc(err.message)}</span></div>`;
    form.elements.password.focus();
  }
});
