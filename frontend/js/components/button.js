import { esc } from "../utils.js";
import { icon } from "./icons.js";

/**
 * Reusable Button. Renders an <a> when href is given, else a <button>.
 * @param {{label: string, variant?: "primary"|"secondary"|"ghost", size?: "lg", href?: string,
 *          icon?: string, iconAfter?: boolean, type?: string, block?: boolean, className?: string, attrs?: string}} props
 */
export function Button({ label, variant = "primary", size, href, icon: iconName, iconAfter = false, type = "button", block = false, className = "", attrs = "" }) {
  const cls = ["btn", `btn-${variant}`, size === "lg" && "btn-lg", block && "btn-block", className].filter(Boolean).join(" ");
  const ic = iconName ? icon(iconName) : "";
  const inner = iconAfter ? `<span>${esc(label)}</span>${ic}` : `${ic}<span>${esc(label)}</span>`;
  return href
    ? `<a class="${cls}" href="${esc(href)}" ${attrs}>${inner}</a>`
    : `<button class="${cls}" type="${type}" ${attrs}>${inner}</button>`;
}

/** Put a button into its loading state while a request runs; returns a function that restores it. */
export function setLoading(button, text) {
  const original = button.innerHTML;
  button.disabled = true;
  button.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>${esc(text)}</span>`;
  return () => {
    button.disabled = false;
    button.innerHTML = original;
  };
}
