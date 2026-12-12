// Seletor de tema: botão com a bolinha da cor e o menu com todos os temas.
import { h } from "../core/dom.js";
import { THEMES } from "../core/themes.js";
import { Dropdown } from "./Dropdown.js";

function swatch(key) {
  const t = THEMES[key];
  return h("span", {
    class: "theme-swatch",
    style: { background: `linear-gradient(135deg, ${t.bg} 0 50%, ${t.accent} 50% 100%)`, borderColor: t.border },
  });
}

export class ThemeSelector {
  constructor({ initial, onSelect }) {
    this.dropdown = new Dropdown({
      className: "theme-btn",
      align: "right",
      onSelect,
      renderButton: (key) => h("span", { class: "theme-btn-inner" }, swatch(key), h("span", { class: "theme-btn-name" }, key)),
      renderItem: (key) => h("span", { class: "theme-item" }, swatch(key), h("span", {}, key)),
    });
    this.dropdown.setValues(Object.keys(THEMES));
    this.dropdown.set(initial);
    this.el = this.dropdown.btn;
  }

  set(key) {
    this.dropdown.set(key);
  }

  close() {
    this.dropdown.close(false);
  }
}
