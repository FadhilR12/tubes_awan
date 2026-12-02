import { initPage } from "../page.js";
import { api } from "../api.js";
import { isLoggedIn, currentPath } from "../auth.js";
import { esc, formatDate } from "../utils.js";
import { Photo, ItemCard } from "../components/card.js";
import { Button, setLoading } from "../components/button.js";
import { icon } from "../components/icons.js";
import { toast } from "../components/toast.js";

initPage();

const main = document.getElementById("main");
const id = new URLSearchParams(location.search).get("id");

// "Kembali" leads to the search results when the visitor came from there.
const fromSearch = document.referrer && new URL(document.referrer).pathname.endsWith("cari.html");
const back = fromSearch
  ? { href: new URL(document.referrer).pathname.split("/").pop() + new URL(document.referrer).search, label: "Hasil pencarian" }
  : { href: "index.html", label: "Beranda" };

load();

async function load() {
  if (!id) return renderError("Barang tidak ditemukan", "Alamat halaman ini tidak menyebut barang mana pun.");
  try {
    const item = await api.items.get(id);
    render(item);
    loadRelated(item.id);
  } catch (err) {
    if (err.status === 404) renderError("Barang tidak ditemukan", "Barang ini mungkin sudah dihapus dari daftar.");
    else renderError("Detail barang belum bisa dimuat", err.message, true);
  }
}

function render(item) {
  document.title = `${item.name} - Campus Lost & Found`;
  const claimed = item.status === "claimed";
  main.innerHTML = `
    <div class="container">
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a href="${esc(back.href)}">${back.label}</a>${icon("chevronRight")}
        <span aria-current="page">#${esc(item.id)}</span>
      </nav>
      <article class="detail">
        <div>
          <div class="detail-media">
            ${Photo(item, { eager: true })}
            <span class="badge ${claimed ? "badge-claimed" : "badge-found"}">${claimed ? "Sudah diklaim" : "Ditemukan"}</span>
          </div>
          ${item.photo_credit ? `<p class="photo-credit">Foto ilustrasi: ${esc(item.photo_credit)}</p>` : ""}
        </div>
        <div class="detail-info">
          <span class="card-id">#${esc(item.id)} &middot; ${esc(item.category)}</span>
          <h1>${esc(item.name)}</h1>
          <p class="detail-desc">${esc(item.description)}</p>
          <dl class="info-list">
            ${InfoItem("pin", "Lokasi ditemukan", esc(item.location))}
            ${InfoItem("calendar", "Tanggal ditemukan", formatDate(item.found_at, true))}
            ${InfoItem("tag", "Kategori", esc(item.category))}
            ${InfoItem("building", "Disimpan di", "Kantor Lost &amp; Found, Pusat Informasi Kampus Lt. 1")}
          </dl>
          <div id="claim">${ClaimBox(item)}</div>
        </div>
      </article>
    </div>
    <section class="related" aria-labelledby="related-h">
      <div class="container">
        <h2 id="related-h">Barang temuan lainnya</h2>
        <div class="card-grid" id="related"></div>
      </div>
    </section>`;
  wireClaim(item);
}

function InfoItem(ic, label, valueHtml) {
  return `<div class="info-item"><span class="ic">${icon(ic)}</span><div><dt>${label}</dt><dd>${valueHtml}</dd></div></div>`;
}

function ClaimBox(item) {
  if (item.status === "claimed") {
    return `<div class="alert alert-info">${icon("info")}<span>Barang ini sudah diambil pemiliknya.</span></div>`;
  }
  if (!isLoggedIn()) {
    return `
      <div class="claim-box">
        <h2>Ini barangmu?</h2>
        <p>Masuk dulu untuk mengajukan klaim. Bawa KTM saat mengambil barang di kantor.</p>
        ${Button({ label: "Masuk untuk klaim", size: "lg", block: true, href: `masuk.html?next=${encodeURIComponent(currentPath())}` })}
      </div>`;
  }
  return `
    <form class="claim-box" id="claim-form" novalidate>
      <h2>Ajukan klaim</h2>
      <p>Sebutkan satu ciri yang tidak terlihat di foto. Petugas mencocokkannya sebelum barang diserahkan.</p>
      <div class="field">
        <label for="ciri">Ciri khusus barang</label>
        <textarea id="ciri" name="ciri" required aria-describedby="ciri-error" placeholder="Contoh: ada stiker di bagian bawah"></textarea>
        <p class="field-error" id="ciri-error"></p>
      </div>
      ${Button({ label: "Ajukan klaim", size: "lg", block: true, type: "submit" })}
    </form>`;
}

function wireClaim(item) {
  const form = document.getElementById("claim-form");
  if (!form) return;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const field = form.elements.ciri;
    const error = document.getElementById("ciri-error");
    const ciri = field.value.trim();
    if (ciri.length < 5) {
      field.setAttribute("aria-invalid", "true");
      error.textContent = "Tulis ciri khusus barang, minimal 5 karakter.";
      field.focus();
      return;
    }
    field.removeAttribute("aria-invalid");
    error.textContent = "";
    const restore = setLoading(form.querySelector("button[type=submit]"), "Mengirim...");
    try {
      await api.items.claim(item.id, ciri);
      document.getElementById("claim").innerHTML =
        `<div class="alert alert-success" role="status">${icon("check")}<span>Klaim terkirim. Datang ke Pusat Informasi Kampus Lt. 1 dengan KTM, Senin - Jumat 08.00 - 16.00 WIB.</span></div>`;
      toast("Klaim terkirim");
    } catch (err) {
      restore();
      if (err.status === 401) {
        location.href = `masuk.html?next=${encodeURIComponent(currentPath())}`;
        return;
      }
      error.textContent = err.message;
    }
  });
}

async function loadRelated(currentId) {
  const box = document.getElementById("related");
  try {
    const data = await api.items.list({ page: 1, limit: 6 });
    box.innerHTML = data.items.filter((it) => it.id !== currentId).slice(0, 5).map(ItemCard).join("");
  } catch {
    box.closest(".related").remove();
  }
}

function renderError(title, message, retry = false) {
  main.innerHTML = `
    <div class="container" style="padding-block: var(--s-8)">
      <div class="state" role="alert">
        ${icon(retry ? "wifiOff" : "inbox")}
        <h2>${esc(title)}</h2>
        <p>${esc(message)}</p>
        ${retry ? Button({ label: "Coba lagi", variant: "secondary", attrs: "data-retry" }) : Button({ label: "Kembali ke beranda", variant: "secondary", href: "index.html" })}
      </div>
    </div>`;
  main.querySelector("[data-retry]")?.addEventListener("click", load);
}
