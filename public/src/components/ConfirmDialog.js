// Caixa de confirmação do próprio app, com as cores do tema.
import { h } from "../core/dom.js";
import { pushBack } from "../core/backstack.js";

/**
 * Mostra a caixa e resolve com true (confirmou) ou false (cancelou).
 * Com `infoOnly` aparece só o botão "OK".
 */
export function confirmDialog({ title, message, confirmText = "Confirmar", infoOnly = false }) {
  return new Promise((resolve) => {
    let unback = null;
    const close = (ok) => {
      if (unback) unback();
      layer.classList.remove("is-open");
      setTimeout(() => layer.remove(), 200);
      resolve(ok);
    };
    const buttons = infoOnly
      ? [h("button", { class: "btn btn-accent", type: "button", onclick: () => close(true) }, "OK")]
      : [
          h("button", { class: "btn btn-soft", type: "button", onclick: () => close(false) }, "Cancelar"),
          h("button", { class: "btn btn-danger", type: "button", onclick: () => close(true) }, confirmText),
        ];
    const layer = h(
      "div",
      { class: "dialog-layer" },
      h("div", { class: "scrim", onclick: () => close(false) }),
      h(
        "div",
        { class: "dialog", role: "alertdialog", "aria-modal": "true" },
        h("h3", { class: "dialog-title" }, title),
        h("p", { class: "dialog-message" }, message),
        h("div", { class: "dialog-buttons" }, ...buttons)
      )
    );
    document.body.append(layer);
    requestAnimationFrame(() => layer.classList.add("is-open"));
    unback = pushBack(() => close(false));
  });
}
