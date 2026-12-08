// Campus Lost & Found: satu skrip untuk semua halaman. Tampilan memakai kelas Tailwind.
// Halaman dipilih dari <body data-page="...">.

/* ---------- Konfigurasi ---------- */
// Alamat backend (Go REST API). Ganti saat backend sudah di-host, atau override dari console:
//   localStorage.setItem("lf_api_base", "https://api.contoh.ac.id")
const DEFAULT_API_BASE = "https://52-221-253-93.sslip.io";
const API = (store("lf_api_base") || DEFAULT_API_BASE).replace(/\/+$/, "");
const PAGE_SIZE = 10;
const LAPOR_SOON = "Fitur lapor barang segera hadir.";
const WRAP = "mx-auto w-full max-w-7xl px-4 md:px-12";

/* ---------- Helper ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const params = new URLSearchParams(location.search);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MONTHS = "Januari Februari Maret April Mei Juni Juli Agustus September Oktober November Desember".split(" ");
/** "2026-11-12" -> "12 Nov 2026" (atau "12 November 2026" bila long). */
function formatDate(iso, long = false) {
  const [y, m, d] = String(iso).split("-").map(Number);
  if (!y || !m || !d) return esc(iso);
  return `${String(d).padStart(2, "0")} ${long ? MONTHS[m - 1] : MONTHS[m - 1].slice(0, 3)} ${y}`;
}

/** localStorage/sessionStorage yang aman bila diblokir (mode privat). value null = hapus. */
function store(key, value, storage = "localStorage") {
  try {
    const s = window[storage];
    if (value === undefined) return s.getItem(key);
    value === null ? s.removeItem(key) : s.setItem(key, value);
  } catch {
    return null;
  }
}

/* ---------- API (fetch + JSON) ---------- */
async function request(path, { method = "GET", body, query = {} } = {}) {
  const url = new URL(API + path);
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== "") url.searchParams.set(k, v);
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw Object.assign(new Error("Tidak bisa terhubung ke server. Periksa koneksi atau coba lagi nanti."), { status: 0 });
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(data?.error || `Permintaan gagal (${res.status})`), { status: res.status });
  return data;
}

const id = (v) => encodeURIComponent(v);
export const api = {
  items: {
    list: ({ q, page = 1, limit } = {}) => request("/api/items", { query: { q, page, limit } }),
    get: (itemId) => request(`/api/items/${id(itemId)}`),
    create: (item) => request("/api/items", { method: "POST", body: item }),
    update: (itemId, item) => request(`/api/items/${id(itemId)}`, { method: "PUT", body: item }),
    remove: (itemId) => request(`/api/items/${id(itemId)}`, { method: "DELETE" }),
  },
  auth: {
    register: (user) => request("/api/register", { method: "POST", body: user }),
    login: (email, password) => request("/api/login", { method: "POST", body: { email, password } }),
  },
};
const assetUrl = (p) => (!p ? "" : p.startsWith("http") ? p : API + p);

/* ---------- Sesi login (tanpa token, disimpan di localStorage) ---------- */
function getUser() {
  try {
    return JSON.parse(store("lf_user") || "null");
  } catch {
    return null;
  }
}
const setFlash = (msg) => store("lf_flash", msg, "sessionStorage");
const currentPath = () => (location.pathname.split("/").pop() || "index.html") + location.search;
/** Hanya izinkan kembali ke halaman sendiri, bukan situs lain atau halaman masuk/daftar. */
function nextFromUrl() {
  const raw = params.get("next") || "";
  return ["index.html", "cari.html", "detail.html", "tim.html"].includes(raw.split(/[?#]/)[0]) ? raw : "index.html";
}

/* ---------- Komponen ---------- */
const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  plusCircle: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/>',
  tag: '<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r="1"/>',
  building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/>',
  wifiOff: '<path d="M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M2 8.8a15 15 0 0 1 4.2-2.6M10.7 5.1A15 15 0 0 1 22 8.8M5 12.9a10 10 0 0 1 5.2-2.7M16.8 11.4A10 10 0 0 1 19 12.9M12 20h.01"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
};
const icon = (name, cls = "size-4") =>
  `<svg class="${cls} shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;

const BTN = {
  base: "inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-4 text-sm font-medium no-underline transition active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50",
  primary: "border-transparent bg-primary text-white hover:bg-primary-hover",
  secondary: "border-line-strong bg-white hover:bg-surface",
  ghost: "border-transparent hover:bg-surface",
  lg: "h-12 px-6 text-base",
};
/** Button reusable: <a> bila ada href, selain itu <button>. */
function Button({ label, variant = "primary", lg, href, icon: ic, iconAfter, type = "button", cls = "", attrs = "" }) {
  const c = [BTN.base, BTN[variant], lg && BTN.lg, cls].filter(Boolean).join(" ");
  const i = ic ? icon(ic) : "";
  const inner = iconAfter ? `<span>${esc(label)}</span>${i}` : `${i}<span>${esc(label)}</span>`;
  return href ? `<a class="${c}" href="${esc(href)}" ${attrs}>${inner}</a>` : `<button class="${c}" type="${type}" ${attrs}>${inner}</button>`;
}
/** Tombol jadi status loading selama request; mengembalikan fungsi untuk memulihkannya. */
function setLoading(btn, text) {
  const html = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<span class="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden="true"></span><span>${esc(text)}</span>`;
  return () => ((btn.disabled = false), (btn.innerHTML = html));
}

/** Search Bar reusable: form GET ke cari.html?q=... (jalan juga tanpa JS). */
const SearchBar = (value = "") => `
  <form class="relative order-3 flex basis-full items-center md:order-none md:max-w-xl md:flex-1 md:basis-auto" action="cari.html" method="get" role="search">
    <label class="sr-only" for="search-q">Cari barang</label>
    ${icon("search", "pointer-events-none absolute left-3.5 size-4 text-ink-subtle")}
    <input id="search-q" name="q" type="search" autocomplete="off" enterkeyhint="search" value="${esc(value)}"
      placeholder="Cari barang hilang, KTM, elektronik, kunci..."
      class="h-10 w-full rounded-lg border border-line-strong bg-surface pl-10 pr-12 text-sm transition placeholder:text-ink-subtle focus:border-primary focus:bg-white focus:outline-none focus:ring-[3px] focus:ring-primary-soft [&::-webkit-search-cancel-button]:hidden">
    <button type="submit" aria-label="Cari" class="absolute right-1 grid size-8 place-items-center rounded-md text-ink-muted hover:bg-white hover:text-primary">${icon("search")}</button>
  </form>`;

/** Nav Bar reusable: logo, search bar, Lapor Barang, Masuk/Daftar (atau nama user dan Keluar). */
function Navbar({ search = "", showSearch = true, showLapor = true } = {}) {
  const next = encodeURIComponent(currentPath());
  const user = getUser();
  const lapor = !showLapor
    ? ""
    : Button({ label: "Lapor Barang", variant: "ghost", icon: "plusCircle", cls: "hidden md:inline-flex",
        ...(user ? { attrs: 'data-action="lapor"' } : { href: `masuk.html?next=${next}&intent=lapor` }) });
  const tim = Button({ label: "Tim", variant: "ghost", href: "tim.html", cls: "hidden lg:inline-flex" });
  const actions = user
    ? `${tim}${lapor}
       <span class="inline-flex items-center gap-2 px-2 text-sm font-medium">
         <span class="grid size-8 place-items-center rounded-full bg-primary-soft font-display text-[13px] font-semibold text-primary" aria-hidden="true">${esc((user.name || "?").trim().charAt(0).toUpperCase())}</span>
         <span class="hidden md:inline">${esc((user.name || "").split(" ")[0])}</span>
       </span>
       ${Button({ label: "Keluar", variant: "ghost", icon: "logout", attrs: 'data-action="logout"' })}`
    : `${tim}${lapor}
       ${Button({ label: "Masuk", variant: "ghost", href: `masuk.html?next=${next}` })}
       ${Button({ label: "Daftar", href: `daftar.html?next=${next}` })}`;
  return `
    <header class="sticky top-0 z-50 border-b border-line bg-white">
      <div class="${WRAP} flex flex-wrap items-center gap-x-4 gap-y-2 py-3 md:min-h-16 md:flex-nowrap md:gap-8 md:py-0">
        <a class="whitespace-nowrap font-display text-base font-semibold no-underline md:text-lg" href="index.html">Campus Lost &amp; Found</a>
        ${showSearch ? SearchBar(search) : ""}
        <nav class="ml-auto flex items-center gap-2" aria-label="Akun">${actions}</nav>
      </div>
    </header>`;
}

/** Footer reusable: info kantor Lost & Found. */
const Footer = () => `
  <footer class="mt-auto border-t border-line bg-surface py-10">
    <div class="${WRAP} flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
      <div>
        <h2 class="mb-2 text-[15px]">Kantor Administrasi Lost &amp; Found</h2>
        <address class="grid gap-1 text-[13px] not-italic text-ink-muted">
          <span>Lokasi: Pusat Informasi Kampus Lt. 1</span>
          <span>Jam Operasional: Senin - Jumat (08.00 - 16.00 WIB)</span>
          <span>Kontak: <a class="text-primary no-underline hover:underline" href="mailto:lostandfound@kampus.ac.id">lostandfound@kampus.ac.id</a></span>
        </address>
      </div>
      <div class="grid gap-1 text-[13px] text-ink-muted md:justify-items-end">
        <a class="text-primary no-underline hover:underline" href="tim.html">Tim Pengembang</a>
        <small class="text-[13px]">&copy; ${new Date().getFullYear()} Campus Lost &amp; Found. Hak cipta dilindungi.</small>
      </div>
    </div>
  </footer>`;

const Badge = (claimed, cls = "absolute left-3 top-3") =>
  `<span class="${cls} inline-flex h-6 items-center gap-1.5 rounded-md bg-white px-2 text-xs font-medium shadow-sm before:size-1.5 before:rounded-full before:bg-current ${claimed ? "text-ink-muted" : "text-success"}">${claimed ? "Sudah diklaim" : "Ditemukan"}</span>`;

const PhotoFallback = () => `<div class="grid size-full place-items-center text-ink-subtle">${icon("image", "size-10")}</div>`;
/** Foto barang; bila file gagal dimuat diganti PhotoFallback (lihat listener di initPage). */
const Photo = (item, eager = false) =>
  item.photo_url
    ? `<img class="size-full object-cover transition duration-300 group-hover:scale-[1.03]" src="${esc(assetUrl(item.photo_url))}" alt="Foto ${esc(item.name)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" data-photo>`
    : PhotoFallback();

const GRID = "grid grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-3 md:gap-x-5 md:gap-y-6 lg:grid-cols-4 xl:grid-cols-5";
const CARD = "flex flex-col overflow-hidden rounded-xl border border-line bg-white";
const metaRow = (ic, text) => `<div class="flex items-center gap-2 text-xs text-ink-muted md:text-[13px]">${icon(ic)}<span class="truncate">${text}</span></div>`;

/** Card reusable untuk satu barang: foto 3:4, #ID, nama, lokasi, tanggal. */
const ItemCard = (item) => `
  <a class="group ${CARD} no-underline transition duration-200 hover:-translate-y-0.5 hover:border-transparent hover:shadow-card" href="detail.html?id=${id(item.id)}">
    <div class="relative aspect-[3/4] overflow-hidden bg-surface">
      ${Photo(item)}
      ${item.status === "claimed" ? Badge(true) : ""}
    </div>
    <div class="flex flex-1 flex-col p-3 md:p-4">
      <span class="text-xs tabular-nums text-ink-muted">#${esc(item.id)}</span>
      <h3 class="mt-1 line-clamp-2 min-h-[2.8em] text-sm leading-[1.4] md:text-[15px]">${esc(item.name)}</h3>
      <div class="mt-4 grid gap-1">${metaRow("pin", esc(item.location))}${metaRow("calendar", formatDate(item.found_at))}</div>
    </div>
  </a>`;

const sk = (w, extra = "") => `<div class="mt-2 h-3 rounded bg-[#EFEEEA] ${extra}" style="width:${w}"></div>`;
const CardSkeleton = () => `
  <div class="${CARD} animate-pulse" aria-hidden="true">
    <div class="aspect-[3/4] bg-[#EFEEEA]"></div>
    <div class="p-4">${sk("40%")}${sk("85%", "h-4")}${sk("70%", "!mt-6")}${sk("50%")}</div>
  </div>`;

/** Kotak status (kosong / error) dengan ikon, judul, pesan, dan satu tombol. */
const State = (ic, title, msg, button, role = "") => `
  <div class="grid justify-items-center gap-4 rounded-xl border border-dashed border-line-strong px-6 py-16 text-center" ${role && `role="${role}"`}>
    ${icon(ic, "size-10 stroke-[1.5] text-ink-subtle")}
    <h2 class="text-xl">${esc(title)}</h2>
    <p class="max-w-md text-ink-muted">${esc(msg)}</p>
    ${button}
  </div>`;

const ALERT = { success: "bg-success-soft text-success", info: "bg-primary-soft text-primary-hover", error: "bg-danger-soft text-danger" };
const Alert = (kind, ic, msg, cls = "mt-6") =>
  `<div class="${cls} flex items-start gap-2 rounded-lg px-4 py-3 text-sm ${ALERT[kind]}" role="${kind === "error" ? "alert" : "status"}">${icon(ic, "mt-0.5 size-4")}<span>${esc(msg)}</span></div>`;

/** Pesan singkat di bawah layar (dibacakan screen reader). */
let toastEl, toastTimer;
function toast(msg) {
  if (!toastEl) {
    toastEl = document.createElement("div");
    toastEl.className = "fixed bottom-8 left-1/2 z-[100] flex max-w-[calc(100vw_-_32px)] -translate-x-1/2 translate-y-4 items-center gap-2 rounded-lg bg-ink px-4 py-3 text-sm text-white opacity-0 shadow-card transition duration-200 pointer-events-none";
    toastEl.setAttribute("role", "status");
    document.body.append(toastEl);
  }
  toastEl.innerHTML = `${icon("check")}<span>${esc(msg)}</span>`;
  requestAnimationFrame(() => toastEl.classList.remove("opacity-0", "translate-y-4"));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add("opacity-0", "translate-y-4"), 3200);
}

/* ---------- Setup bersama ---------- */
function initPage(navProps) {
  $("#navbar").outerHTML = Navbar(navProps);
  $("#footer").outerHTML = Footer();
  $("header").addEventListener("click", (e) => {
    const action = e.target.closest("[data-action]")?.dataset.action;
    if (action === "logout") {
      store("lf_user", null);
      setFlash("Kamu sudah keluar.");
      location.reload();
    } else if (action === "lapor") toast(LAPOR_SOON);
  });
  // Foto yang gagal dimuat diganti ikon (satu listener untuk seluruh halaman).
  document.addEventListener("error", (e) => {
    if (e.target.matches?.("img[data-photo]")) e.target.outerHTML = PhotoFallback();
  }, true);
  const flash = store("lf_flash", undefined, "sessionStorage");
  if (flash) {
    setFlash(null);
    setTimeout(() => toast(flash), 150);
  }
}

/** Grid kartu dari GET /api/items, per halaman ("Muat Lebih Banyak Barang"). */
function mountItemList(root, { q = "", empty, onLoad } = {}) {
  let page = 0, shown = 0;
  root.innerHTML = `
    <div class="${GRID}" data-grid aria-live="polite">${CardSkeleton().repeat(PAGE_SIZE)}</div>
    <div data-state></div>
    <div class="mt-12 hidden justify-items-center gap-3" data-end>
      ${Button({ label: "Muat Lebih Banyak Barang", variant: "secondary", lg: true, icon: "chevronDown", attrs: "data-more" })}
      <small class="text-[13px] text-ink-muted" data-count></small>
    </div>`;
  const [grid, state, end, more, count] = ["grid", "state", "end", "more", "count"].map((k) => $(`[data-${k}]`, root));

  async function load() {
    const first = page === 0;
    const restore = first ? null : setLoading(more, "Memuat...");
    try {
      const data = await api.items.list({ q, page: page + 1, limit: PAGE_SIZE });
      page = data.page;
      const cards = data.items.map(ItemCard).join("");
      if (first) grid.innerHTML = cards;
      else grid.insertAdjacentHTML("beforeend", cards);
      shown += data.items.length;
      onLoad?.(data);
      if (!data.total) {
        state.innerHTML = State("inbox", "Belum ada barang yang cocok",
          empty || "Coba kata kunci lain seperti nama barang, warna, atau lokasi.",
          Button({ label: "Lihat semua barang", variant: "secondary", href: "index.html" }));
        return;
      }
      end.classList.replace("hidden", "grid");
      more.classList.toggle("hidden", shown >= data.total);
      count.textContent = `Menampilkan 1-${shown} dari total ${data.total} arsip barang`;
    } catch (err) {
      if (!first) return (count.textContent = err.message);
      grid.innerHTML = "";
      state.innerHTML = State("wifiOff", "Daftar barang belum bisa dimuat", err.message,
        Button({ label: "Coba lagi", variant: "secondary", attrs: "data-retry" }), "alert");
      $("[data-retry]", state).onclick = () => {
        grid.innerHTML = CardSkeleton().repeat(PAGE_SIZE);
        state.innerHTML = "";
        load();
      };
    } finally {
      restore?.();
    }
  }
  more.addEventListener("click", load);
  load();
}

/* ---------- Form ---------- */
/** Tampilkan error di bawah tiap field ({name: pesan}); fokus ke yang pertama. true bila ada error. */
function showFieldErrors(form, errors) {
  let first = null;
  for (const el of form.querySelectorAll("input")) {
    const msg = errors[el.name];
    msg ? el.setAttribute("aria-invalid", "true") : el.removeAttribute("aria-invalid");
    $(`#${el.id}-error`, form).textContent = msg || "";
    if (msg) first ??= el;
  }
  first?.focus();
  return Boolean(first);
}
function initForm(form) {
  form.addEventListener("input", (e) => {
    e.target.removeAttribute("aria-invalid");
    const box = $(`#${e.target.id}-error`, form);
    if (box) box.textContent = "";
  });
}

/* ---------- Halaman ---------- */
const pages = {
  tim() {
    initPage();
  },

  home() {
    initPage();
    mountItemList($("#items"));
  },

  cari() {
    const q = (params.get("q") || "").trim();
    initPage({ search: q });
    $("#title").innerHTML = q ? `Hasil pencarian untuk <mark class="rounded-md bg-primary-soft px-1.5 text-primary-hover">${esc(q)}</mark>` : "Semua barang";
    document.title = `${q ? `"${q}"` : "Semua barang"} - Campus Lost & Found`;
    mountItemList($("#items"), {
      q,
      empty: `Tidak ada barang yang cocok dengan "${q}". Coba kata kunci lain seperti nama barang, warna, atau lokasi.`,
      onLoad: (d) => ($("#subtitle").textContent = d.total ? `Ditemukan ${d.total} barang. Klik kartu untuk melihat detail.` : ""),
    });
  },

  detail() {
    initPage();
    const main = $("main");
    const itemId = params.get("id");
    // "Kembali" ke hasil pencarian bila pengunjung datang dari sana.
    const ref = document.referrer ? new URL(document.referrer) : null;
    const back = ref?.pathname.endsWith("cari.html")
      ? { href: "cari.html" + ref.search, label: "Hasil pencarian" }
      : { href: "index.html", label: "Beranda" };

    const fail = (title, msg, retry) => {
      main.setAttribute("aria-busy", "false");
      main.innerHTML = `<div class="${WRAP} py-16">${State(retry ? "wifiOff" : "inbox", title, msg,
        retry ? Button({ label: "Coba lagi", variant: "secondary", attrs: "data-retry" })
              : Button({ label: "Kembali ke beranda", variant: "secondary", href: "index.html" }), "alert")}</div>`;
      if (retry) $("[data-retry]", main).onclick = load;
    };
    const info = (ic, label, value) => `
      <div class="grid grid-cols-[40px_1fr] items-center gap-4 p-4">
        <span class="grid size-10 place-items-center rounded-lg bg-surface text-ink-muted">${icon(ic)}</span>
        <div><dt class="text-xs text-ink-muted">${label}</dt><dd class="font-medium">${value}</dd></div>
      </div>`;

    async function load() {
      if (!itemId) return fail("Barang tidak ditemukan", "Alamat halaman ini tidak menyebut barang mana pun.");
      let item;
      try {
        item = await api.items.get(itemId);
      } catch (err) {
        return err.status === 404
          ? fail("Barang tidak ditemukan", "Barang ini mungkin sudah dihapus dari daftar.")
          : fail("Detail barang belum bisa dimuat", err.message, true);
      }
      const claimed = item.status === "claimed";
      document.title = `${item.name} - Campus Lost & Found`;
      main.setAttribute("aria-busy", "false");
      main.innerHTML = `
        <div class="${WRAP}">
          <nav class="flex flex-wrap items-center gap-2 py-6 text-sm text-ink-muted" aria-label="Breadcrumb">
            <a class="no-underline hover:text-primary" href="${esc(back.href)}">${back.label}</a>${icon("chevronRight")}
            <span class="font-medium text-ink" aria-current="page">#${esc(item.id)}</span>
          </nav>
          <article class="grid gap-12 pb-16 lg:grid-cols-[5fr_6fr]">
            <div>
              <div class="relative aspect-[4/3] max-h-[640px] overflow-hidden rounded-xl bg-surface lg:aspect-[3/4]">
                ${Photo(item, true)}
                ${Badge(claimed, "absolute left-4 top-4")}
              </div>
              ${item.photo_credit ? `<p class="mt-2 text-xs text-ink-subtle">Foto ilustrasi: ${esc(item.photo_credit)}</p>` : ""}
            </div>
            <div>
              <span class="text-xs tabular-nums text-ink-muted">#${esc(item.id)} &middot; ${esc(item.category)}</span>
              <h1 class="mt-2 text-2xl tracking-tight md:text-[32px]">${esc(item.name)}</h1>
              <p class="mt-4 text-ink-muted">${esc(item.description)}</p>
              <dl class="my-8 divide-y divide-line overflow-hidden rounded-xl border border-line">
                ${info("pin", "Lokasi ditemukan", esc(item.location))}
                ${info("calendar", "Tanggal ditemukan", formatDate(item.found_at, true))}
                ${info("tag", "Kategori", esc(item.category))}
                ${info("building", "Disimpan di", "Kantor Lost &amp; Found, Pusat Informasi Kampus Lt. 1")}
              </dl>
              ${claimed
                ? Alert("info", "info", "Barang ini sudah diambil pemiliknya.", "")
                : `<div class="grid gap-4 rounded-xl border border-line p-6">
                     <h2 class="text-lg">Ini barangmu?</h2>
                     <p class="text-sm text-ink-muted">Datang ke Pusat Informasi Kampus Lt. 1, Senin - Jumat 08.00 - 16.00 WIB. Bawa KTM dan sebutkan ciri khusus barang kepada petugas.</p>
                   </div>`}
            </div>
          </article>
        </div>
        <section class="bg-surface pb-20 pt-12" aria-labelledby="related-h" id="related">
          <div class="${WRAP}">
            <h2 id="related-h" class="mb-6 text-2xl">Barang temuan lainnya</h2>
            <div class="${GRID}" data-grid></div>
          </div>
        </section>`;
      try {
        const data = await api.items.list({ page: 1, limit: 6 });
        $("#related [data-grid]").innerHTML = data.items.filter((it) => it.id !== item.id).slice(0, 5).map(ItemCard).join("");
      } catch {
        $("#related").remove();
      }
    }
    load();
  },

  masuk() {
    const next = nextFromUrl();
    const intent = params.get("intent");
    if (getUser()) return location.replace(next);
    initPage({ showSearch: false, showLapor: false });
    const form = $("#form");
    const notice = $("#notice");
    $("#to-register").href = `daftar.html?next=${encodeURIComponent(next)}`;
    initForm(form);

    if (params.get("registered")) {
      notice.innerHTML = Alert("success", "check", "Akun berhasil dibuat. Masuk untuk melanjutkan.");
      form.elements.email.value = params.get("email") || "";
      form.elements.password.focus();
    } else if (intent === "lapor") {
      notice.innerHTML = Alert("info", "info", "Masuk dulu untuk melaporkan barang.");
    } else if (next !== "index.html") {
      notice.innerHTML = Alert("info", "info", "Masuk untuk kembali ke halaman sebelumnya.");
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = form.elements.email.value.trim();
      const password = form.elements.password.value;
      if (showFieldErrors(form, {
        email: !EMAIL_RE.test(email) && "Tulis email dengan @, misalnya nama@student.kampus.ac.id.",
        password: !password && "Tulis kata sandimu.",
      })) return;

      const restore = setLoading($("button[type=submit]", form), "Masuk...");
      try {
        const { user } = await api.auth.login(email, password);
        store("lf_user", JSON.stringify(user));
        setFlash(intent === "lapor" ? LAPOR_SOON : `Selamat datang, ${user.name.split(" ")[0]}!`);
        location.href = next; // kembali ke halaman sebelumnya
      } catch (err) {
        restore();
        notice.innerHTML = Alert("error", "alert", err.message);
        form.elements.password.focus();
      }
    });
  },

  daftar() {
    const next = nextFromUrl();
    if (getUser()) return location.replace(next);
    initPage({ showSearch: false, showLapor: false });
    const form = $("#form");
    const notice = $("#notice");
    $("#to-login").href = `masuk.html?next=${encodeURIComponent(next)}`;
    initForm(form);

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(form));
      const user = { name: v.name.trim(), nim: v.nim.trim(), email: v.email.trim(), password: v.password };
      if (showFieldErrors(form, {
        name: !user.name && "Tulis nama lengkapmu.",
        nim: !/^\d{8,15}$/.test(user.nim) && "NIM berupa 8 sampai 15 digit angka.",
        email: !EMAIL_RE.test(user.email) && "Tulis email dengan @, misalnya nama@student.kampus.ac.id.",
        password: user.password.length < 8 && "Kata sandi minimal 8 karakter.",
      })) return;

      notice.innerHTML = "";
      const restore = setLoading($("button[type=submit]", form), "Mendaftarkan...");
      try {
        await api.auth.register(user);
        // Alur: Daftar -> form registrasi -> Masuk -> kembali ke halaman sebelumnya
        location.href = `masuk.html?${new URLSearchParams({ registered: "1", email: user.email, next })}`;
      } catch (err) {
        restore();
        if (err.status === 409) showFieldErrors(form, { email: err.message });
        else notice.innerHTML = Alert("error", "alert", err.message);
      }
    });
  },
};

pages[document.body.dataset.page]?.();
