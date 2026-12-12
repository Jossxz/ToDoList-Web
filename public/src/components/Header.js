// Cabeçalho: título, contador de tasks ativas (que também mostra avisos rápidos),
// seletor de tema e o botão do modo foco (lista compacta de pendentes).
import { h } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { FLASH_MS } from "../core/settings.js";
import { ThemeSelector } from "./ThemeSelector.js";

export class Header {
  constructor({ theme, onThemeSelect, onFocusMode }) {
    this._flashTimer = null;
    this._countText = "";
    this._countActive = false;

    this.count = h("span", { class: "header-count" });
    this.themeSelector = new ThemeSelector({ initial: theme, onSelect: onThemeSelect });
    this.focusBtn = h("button", {
      class: "icon-btn",
      type: "button",
      "aria-label": "Modo foco",
      html: icon("expand", 18),
      onclick: onFocusMode,
    });
    this.el = h(
      "header",
      { class: "app-header" },
      h("div", { class: "header-titles" }, h("h1", { class: "header-title" }, "Tasks"), this.count),
      h("div", { class: "header-actions" }, this.themeSelector.el, this.focusBtn)
    );
  }

  setCount(text, active) {
    this._countText = text;
    this._countActive = active;
    if (!this._flashTimer) this._renderCount();
  }

  _renderCount() {
    this.count.textContent = this._countText;
    this.count.classList.toggle("is-active", this._countActive);
    this.count.classList.remove("is-flash");
  }

  flash(message) {
    clearTimeout(this._flashTimer);
    this.count.textContent = message;
    this.count.classList.add("is-active", "is-flash");
    this._flashTimer = setTimeout(() => {
      this._flashTimer = null;
      this._renderCount();
    }, FLASH_MS);
  }
}
