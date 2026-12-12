// Barra de abas no rodapé: Tasks, Log e Diário (o painel lateral do desktop vira abas no celular).
import { h } from "../core/dom.js";
import { icon } from "../core/icons.js";

export const TABS = [
  { key: "tasks", label: "Tasks", icon: "list" },
  { key: "log", label: "Log", icon: "clock" },
  { key: "diary", label: "Diário", icon: "book" },
];

export class TabBar {
  constructor({ onChange }) {
    this.current = "tasks";
    this.buttons = new Map();
    this.badge = h("span", { class: "tab-badge", hidden: true });
    this.el = h(
      "nav",
      { class: "tabbar" },
      ...TABS.map((tab) => {
        const btn = h(
          "button",
          { class: "tab", type: "button", onclick: () => this.select(tab.key, onChange) },
          h("span", { class: "tab-icon", html: icon(tab.icon, 20) }),
          h("span", { class: "tab-label" }, tab.label),
          tab.key === "tasks" ? this.badge : null
        );
        this.buttons.set(tab.key, btn);
        return btn;
      })
    );
    this._mark();
  }

  select(key, onChange) {
    if (key === this.current) return;
    this.current = key;
    this._mark();
    if (onChange) onChange(key);
  }

  setBadge(count) {
    this.badge.hidden = !count;
    this.badge.textContent = count > 99 ? "99+" : String(count);
  }

  _mark() {
    for (const [key, btn] of this.buttons) btn.classList.toggle("is-active", key === this.current);
  }
}
