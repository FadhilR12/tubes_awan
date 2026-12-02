import { initPage } from "../page.js";
import { api } from "../api.js";
import { esc, formatDate } from "../utils.js";
import { Photo, ItemCard } from "../components/card.js";
import { Button } from "../components/button.js";
import { icon } from "../components/icons.js";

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
          ${PickupBox(item)}
        </div>
      </article>
    </div>
    <section class="related" aria-labelledby="related-h">
      <div class="container">
        <h2 id="related-h">Barang temuan lainnya</h2>
        <div class="card-grid" id="related"></div>
      </div>
    </section>`;
}

function InfoItem(ic, label, valueHtml) {
  return `<div class="info-item"><span class="ic">${icon(ic)}</span><div><dt>${label}</dt><dd>${valueHtml}</dd></div></div>`;
}

function PickupBox(item) {
  if (item.status === "claimed") {
    return `<div class="alert alert-info">${icon("info")}<span>Barang ini sudah diambil pemiliknya.</span></div>`;
  }
  return `
    <div class="claim-box">
      <h2>Ini barangmu?</h2>
      <p>Datang ke Pusat Informasi Kampus Lt. 1, Senin - Jumat 08.00 - 16.00 WIB. Bawa KTM dan sebutkan ciri khusus barang kepada petugas.</p>
    </div>`;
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
