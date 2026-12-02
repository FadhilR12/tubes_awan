import { esc, formatDate } from "../utils.js";
import { assetUrl } from "../api.js";
import { icon } from "./icons.js";

/** Reusable Card for one item: 3:4 photo, #ID, name, location, date. Links to the detail page. */
export function ItemCard(item) {
  const claimed = item.status === "claimed";
  return `
    <a class="card" href="detail.html?id=${encodeURIComponent(item.id)}">
      <div class="card-media">
        ${Photo(item)}
        ${claimed ? '<span class="badge badge-claimed">Sudah diklaim</span>' : ""}
      </div>
      <div class="card-body">
        <span class="card-id">#${esc(item.id)}</span>
        <h3 class="card-title">${esc(item.name)}</h3>
        <div class="card-meta">
          <div class="meta-row">${icon("pin")}<span>${esc(item.location)}</span></div>
          <div class="meta-row">${icon("calendar")}<span>${formatDate(item.found_at)}</span></div>
        </div>
      </div>
    </a>`;
}

/** The item photo, with a plain fallback if the file does not load. */
export function Photo(item, { eager = false } = {}) {
  if (!item.photo_url) return PhotoFallback();
  return `<img src="${esc(assetUrl(item.photo_url))}" alt="Foto ${esc(item.name)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" data-photo>`;
}

function PhotoFallback() {
  return `<div class="img-fallback">${icon("image")}</div>`;
}

/** Swap any item photo that fails to load for the plain fallback (one listener for the page). */
export function installPhotoFallback() {
  document.addEventListener(
    "error",
    (e) => {
      const img = e.target;
      if (img instanceof HTMLImageElement && img.hasAttribute("data-photo")) {
        img.insertAdjacentHTML("afterend", PhotoFallback());
        img.remove();
      }
    },
    true,
  );
}

/** Grey placeholder card shown while the list loads. */
export function CardSkeleton() {
  return `
    <div class="card is-skeleton" aria-hidden="true">
      <div class="card-media"></div>
      <div class="card-body">
        <div class="sk-line" style="width:40%"></div>
        <div class="sk-line" style="width:85%;height:16px"></div>
        <div class="sk-line" style="width:70%;margin-top:24px"></div>
        <div class="sk-line" style="width:50%"></div>
      </div>
    </div>`;
}
