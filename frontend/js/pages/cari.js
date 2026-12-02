import { initPage } from "../page.js";
import { mountItemList } from "../components/itemlist.js";
import { esc } from "../utils.js";

const q = (new URLSearchParams(location.search).get("q") || "").trim();
initPage({ search: q });

const title = document.getElementById("title");
const subtitle = document.getElementById("subtitle");
title.innerHTML = q ? `Hasil pencarian untuk <mark>${esc(q)}</mark>` : "Semua barang";
document.title = `${q ? `"${q}"` : "Semua barang"} - Campus Lost & Found`;

mountItemList(document.getElementById("items"), {
  q,
  empty: `Tidak ada barang yang cocok dengan "${q}". Coba kata kunci lain seperti nama barang, warna, atau lokasi.`,
  onLoad: (data) => {
    subtitle.textContent = data.total
      ? `Ditemukan ${data.total} barang. Klik kartu untuk melihat detail.`
      : "";
  },
});
