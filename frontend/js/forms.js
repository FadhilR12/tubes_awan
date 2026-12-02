// Form helpers: show each error under its own field, focus the first one.

/** Mark fields from a {name: message} map; returns true when there were errors. */
export function showFieldErrors(form, errors) {
  let first = null;
  for (const el of form.querySelectorAll("input, textarea")) {
    const msg = errors[el.name];
    const box = form.querySelector(`#${el.id}-error`);
    if (msg) {
      el.setAttribute("aria-invalid", "true");
      first ??= el;
    } else {
      el.removeAttribute("aria-invalid");
    }
    if (box) box.textContent = msg || "";
  }
  first?.focus();
  return Boolean(first);
}

/** Clear a field's error as soon as the visitor edits it. */
export function clearOnInput(form) {
  form.addEventListener("input", (e) => {
    const el = e.target;
    if (!el.name) return;
    el.removeAttribute("aria-invalid");
    const box = form.querySelector(`#${el.id}-error`);
    if (box) box.textContent = "";
  });
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
