// Menu suspenso genérico: um botão que abre uma lista flutuante de opções.
import { h } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { pushBack } from "../core/backstack.js";

export class Dropdown {
  /**
   * @param {object} opts
   * @param {(value:string)=>void} opts.onSelect
   * @param {(value:string)=>Node|string} [opts.renderItem] conteúdo de cada opção
   * @param {(value:string)=>Node|string} [opts.renderButton] conteúdo do botão
   * @param {string} [opts.className]
   * @param {"left"|"right"} [opts.align]
   */
  constructor({ onSelect, renderItem, renderButton, className = "", align = "left" }) {
    this.onSelect = onSelect;
    this.renderItem = renderItem || ((v) => v);
    this.renderButton = renderButton || ((v) => v);
    this.align = align;
    this.values = [];
    this.value = "";
    this.menu = null;
    this._unback = null;

    this.label = h("span", { class: "dropdown-label" });
    this.btn = h(
      "button",
      { class: `dropdown-btn ${className}`, type: "button", onclick: () => this.toggle() },
      this.label,
      h("span", { class: "dropdown-chevron", html: icon("chevron", 14, 2.2) })
    );
    this._onOutside = (e) => {
      if (this.menu && !this.menu.contains(e.target) && !this.btn.contains(e.target)) this.close();
    };
    this._onViewport = () => this.close(false);
  }

  setValues(values) {
    this.values = values;
    if (this.menu) this._fillMenu();
  }

  set(value) {
    this.value = value;
    this.label.replaceChildren(this.renderButton(value));
    if (this.menu) this._fillMenu();
  }

  toggle() {
    if (this.menu) this.close();
    else this.open();
  }

  open() {
    if (this.menu) return;
    this.menu = h("div", { class: "dropdown-menu", role: "listbox" });
    this._fillMenu();
    document.body.append(this.menu);
    this._position();
    requestAnimationFrame(() => this.menu && this.menu.classList.add("is-open"));
    this.btn.classList.add("is-active");
    document.addEventListener("pointerdown", this._onOutside, true);
    window.addEventListener("resize", this._onViewport);
    this._unback = pushBack(() => this.close());
  }

  close(animate = true) {
    const menu = this.menu;
    if (!menu) return;
    this.menu = null;
    this.btn.classList.remove("is-active");
    document.removeEventListener("pointerdown", this._onOutside, true);
    window.removeEventListener("resize", this._onViewport);
    if (this._unback) this._unback();
    this._unback = null;
    if (!animate) {
      menu.remove();
      return;
    }
    menu.classList.remove("is-open");
    setTimeout(() => menu.remove(), 180);
  }

  _fillMenu() {
    this.menu.replaceChildren(
      ...this.values.map((v) =>
        h(
          "button",
          {
            class: `dropdown-item${v === this.value ? " is-selected" : ""}`,
            type: "button",
            role: "option",
            onclick: () => {
              this.set(v);
              this.close();
              this.onSelect(v);
            },
          },
          this.renderItem(v),
          v === this.value ? h("span", { class: "dropdown-check", html: icon("check", 16, 2.4) }) : null
        )
      )
    );
  }

  _position() {
    const r = this.btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const m = this.menu;
    m.style.minWidth = `${Math.max(r.width, 180)}px`;
    m.style.maxHeight = `${Math.max(160, vh - r.bottom - 24)}px`;
    m.style.top = `${r.bottom + 6}px`;
    const width = m.offsetWidth;
    let left = this.align === "right" ? r.right - width : r.left;
    left = Math.max(10, Math.min(left, vw - width - 10));
    m.style.left = `${left}px`;
    m.style.transformOrigin = this.align === "right" ? "top right" : "top left";
  }
}
