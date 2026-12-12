// Filtro por tag ("Todas", "Sem tag" e as categorias usadas nas tasks).
import { h } from "../core/dom.js";
import { categoryColor } from "../core/colors.js";
import { FILTER_ALL, FILTER_NONE } from "../core/store.js";
import { Dropdown } from "./Dropdown.js";

export class CategoryFilter {
  constructor({ onChange, getAccent }) {
    this.getAccent = getAccent;
    const dot = (v) =>
      v === FILTER_ALL || v === FILTER_NONE
        ? null
        : h("span", { class: "tag-dot", style: { background: categoryColor(v, this.getAccent()) } });
    const label = (v) => h("span", { class: "tag-option" }, dot(v), v === FILTER_ALL || v === FILTER_NONE ? v : `#${v}`);
    this.dropdown = new Dropdown({ className: "filter-btn", onSelect: onChange, renderItem: label, renderButton: label });
    this.el = h("div", { class: "filter-row" }, h("span", { class: "filter-label" }, "Tag:"), this.dropdown.btn);
    this.value = FILTER_ALL;
  }

  sync(categories, selected) {
    const values = [FILTER_ALL, FILTER_NONE, ...categories];
    const value = values.includes(selected) ? selected : FILTER_ALL;
    this.dropdown.setValues(values);
    this.dropdown.set(value);
    this.value = value;
    return value;
  }

  close() {
    this.dropdown.close(false);
  }
}
