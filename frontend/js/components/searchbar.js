import { esc } from "../utils.js";
import { icon } from "./icons.js";

/** Reusable Search Bar: submits to cari.html?q=... (a plain GET form, works without JS too). */
export function SearchBar(value = "") {
  return `
    <form class="search-bar" action="cari.html" method="get" role="search">
      <label class="sr-only" for="search-q">Cari barang</label>
      ${icon("search", "icon icon-search")}
      <input id="search-q" name="q" type="search" autocomplete="off" enterkeyhint="search"
        placeholder="Cari barang hilang, KTM, elektronik, kunci..." value="${esc(value)}">
      <button type="submit" aria-label="Cari">${icon("search")}</button>
    </form>`;
}
