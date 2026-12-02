import { esc } from "../utils.js";
import { icon } from "./icons.js";

let el;
let timer;

/** Show a short message at the bottom of the screen (read out by screen readers). */
export function toast(message) {
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    document.body.appendChild(el);
  }
  el.innerHTML = `${icon("check")}<span>${esc(message)}</span>`;
  requestAnimationFrame(() => el.classList.add("show"));
  clearTimeout(timer);
  timer = setTimeout(() => el.classList.remove("show"), 3200);
}
