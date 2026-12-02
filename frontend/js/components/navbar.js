import { esc } from "../utils.js";
import { getUser, isLoggedIn, clearSession, currentPath, setFlash } from "../auth.js";
import { Button } from "./button.js";
import { SearchBar } from "./searchbar.js";
import { toast } from "./toast.js";

const LAPOR_SOON = "Fitur lapor barang segera hadir.";

/**
 * Reusable Nav Bar: logo, search bar, Lapor Barang, Masuk/Daftar (or the user and Keluar).
 * showSearch / showLapor: false on the Daftar and Masuk pages.
 */
export function Navbar({ search = "", showSearch = true, showLapor = true } = {}) {
  const next = encodeURIComponent(currentPath());
  const user = getUser();
  const lapor = !showLapor
    ? ""
    : isLoggedIn()
      ? Button({ label: "Lapor Barang", variant: "ghost", icon: "plusCircle", className: "hide-sm", attrs: 'data-action="lapor"' })
      : Button({ label: "Lapor Barang", variant: "ghost", icon: "plusCircle", href: `masuk.html?next=${next}&intent=lapor`, className: "hide-sm" });
  const actions = isLoggedIn()
    ? `${lapor}
       <span class="nav-user"><span class="avatar" aria-hidden="true">${esc((user?.name || "?").trim().charAt(0).toUpperCase())}</span><span class="hide-sm">${esc((user?.name || "").split(" ")[0])}</span></span>
       ${Button({ label: "Keluar", variant: "ghost", icon: "logout", attrs: 'data-action="logout"' })}`
    : `${lapor}
       ${Button({ label: "Masuk", variant: "ghost", href: `masuk.html?next=${next}` })}
       ${Button({ label: "Daftar", variant: "primary", href: `daftar.html?next=${next}` })}`;

  return `
    <header class="navbar">
      <div class="container navbar-inner">
        <a class="brand" href="index.html">Campus Lost &amp; Found</a>
        ${showSearch ? SearchBar(search) : ""}
        <nav class="nav-actions" aria-label="Akun">${actions}</nav>
      </div>
    </header>`;
}

export function mountNavbar(target, props) {
  target.outerHTML = Navbar(props);
  const header = document.querySelector(".navbar");
  header.addEventListener("click", (e) => {
    const action = e.target.closest("[data-action]")?.dataset.action;
    if (action === "logout") {
      clearSession();
      setFlash("Kamu sudah keluar.");
      location.reload();
    } else if (action === "lapor") {
      toast(LAPOR_SOON);
    }
  });
}

export { LAPOR_SOON };
