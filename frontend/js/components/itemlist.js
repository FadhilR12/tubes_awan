import { api } from "../api.js";
import { PAGE_SIZE } from "../config.js";
import { esc } from "../utils.js";
import { ItemCard, CardSkeleton } from "./card.js";
import { Button, setLoading } from "./button.js";
import { icon } from "./icons.js";

/**
 * A grid of item cards fed by GET /api/items, page by page ("Muat Lebih Banyak Barang").
 * @param {HTMLElement} root   element to render into
 * @param {{q?: string, empty?: string, onLoad?: (data) => void}} opts
 */
export function mountItemList(root, { q = "", empty = "", onLoad } = {}) {
  let page = 0;
  let shown = 0;
  let total = 0;

  root.innerHTML = `
    <div class="card-grid" data-grid aria-live="polite" aria-busy="true">${CardSkeleton().repeat(PAGE_SIZE)}</div>
    <div data-state></div>
    <div class="list-end" data-end hidden>
      ${Button({ label: "Muat Lebih Banyak Barang", variant: "secondary", size: "lg", icon: "chevronDown", attrs: "data-more" })}
      <small data-count></small>
    </div>`;
  const grid = root.querySelector("[data-grid]");
  const state = root.querySelector("[data-state]");
  const end = root.querySelector("[data-end]");
  const more = root.querySelector("[data-more]");
  const count = root.querySelector("[data-count]");

  async function load() {
    const first = page === 0;
    const restore = first ? null : setLoading(more, "Memuat...");
    try {
      const data = await api.items.list({ q, page: page + 1, limit: PAGE_SIZE });
      page = data.page;
      total = data.total;
      const cards = data.items.map(ItemCard).join("");
      if (first) grid.innerHTML = cards;
      else grid.insertAdjacentHTML("beforeend", cards);
      shown += data.items.length;
      state.innerHTML = "";
      onLoad?.(data);
      renderEnd();
    } catch (err) {
      if (first) {
        grid.innerHTML = "";
        end.hidden = true;
        state.innerHTML = ErrorState(err.message);
        state.querySelector("[data-retry]").addEventListener("click", () => {
          grid.innerHTML = CardSkeleton().repeat(PAGE_SIZE);
          state.innerHTML = "";
          load();
        });
      } else {
        count.textContent = err.message;
      }
    } finally {
      grid.setAttribute("aria-busy", "false");
      restore?.();
    }
  }

  function renderEnd() {
    if (total === 0) {
      end.hidden = true;
      state.innerHTML = EmptyState(empty);
      return;
    }
    end.hidden = false;
    more.hidden = shown >= total;
    count.textContent = `Menampilkan 1-${shown} dari total ${total} arsip barang`;
  }

  more.addEventListener("click", load);
  load();
}

function ErrorState(message) {
  return `
    <div class="state" role="alert">
      ${icon("wifiOff")}
      <h2>Daftar barang belum bisa dimuat</h2>
      <p>${esc(message)}</p>
      ${Button({ label: "Coba lagi", variant: "secondary", attrs: "data-retry" })}
    </div>`;
}

function EmptyState(message) {
  return `
    <div class="state">
      ${icon("inbox")}
      <h2>Belum ada barang yang cocok</h2>
      <p>${esc(message || "Coba kata kunci lain seperti nama barang, warna, atau lokasi.")}</p>
      ${Button({ label: "Lihat semua barang", variant: "secondary", href: "index.html" })}
    </div>`;
}
