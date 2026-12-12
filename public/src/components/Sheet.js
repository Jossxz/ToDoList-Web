// Folha que sobe de baixo (substitui as janelas extras da versão desktop).
import { h } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { pushBack } from "../core/backstack.js";

export class Sheet {
  constructor({ title = "", actions = [], className = "", onClose = null } = {}) {
    this.onClose = onClose;
    this._unback = null;
    this.titleEl = h("h2", { class: "sheet-title" }, title);
    this.closeBtn = h("button", {
      class: "icon-btn",
      type: "button",
      "aria-label": "Fechar",
      html: icon("close", 18),
      onclick: () => this.close(),
    });
    this.body = h("div", { class: "sheet-body" });
    this.footer = h("div", { class: "sheet-footer" });
    this.panel = h(
      "div",
      { class: `sheet ${className}`, role: "dialog", "aria-modal": "true" },
      h("div", { class: "sheet-grip" }),
      h("div", { class: "sheet-head" }, this.titleEl, h("div", { class: "sheet-actions" }, ...actions, this.closeBtn)),
      this.body,
      this.footer
    );
    this.scrim = h("div", { class: "scrim", onclick: () => this.close() });
    this.el = h("div", { class: "sheet-layer" }, this.scrim, this.panel);
  }

  get isOpen() {
    return this.el.isConnected;
  }

  setTitle(text) {
    this.titleEl.textContent = text;
  }

  open() {
    if (this.isOpen) return;
    document.body.append(this.el);
    requestAnimationFrame(() => this.el.classList.add("is-open"));
    this._unback = pushBack(() => this.close());
  }

  close() {
    if (!this.isOpen || this._closing) return;
    this._closing = true;
    if (this._unback) this._unback();
    this._unback = null;
    this.el.classList.remove("is-open");
    setTimeout(() => {
      this.el.remove();
      this._closing = false;
      if (this.onClose) this.onClose();
    }, 260);
  }
}
