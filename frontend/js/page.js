// Shared page setup: nav bar, footer, one-time flash message, photo fallback.
import { mountNavbar } from "./components/navbar.js";
import { mountFooter } from "./components/footer.js";
import { installPhotoFallback } from "./components/card.js";
import { toast } from "./components/toast.js";
import { takeFlash } from "./auth.js";

export function initPage(navProps) {
  const nav = document.getElementById("navbar");
  const foot = document.getElementById("footer");
  if (nav) mountNavbar(nav, navProps);
  if (foot) mountFooter(foot);
  installPhotoFallback();
  const flash = takeFlash();
  if (flash) setTimeout(() => toast(flash), 150);
}
