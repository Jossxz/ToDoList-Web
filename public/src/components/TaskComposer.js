// Campos para adicionar uma task nova (título + categoria/tag).
import { h } from "../core/dom.js";
import { icon } from "../core/icons.js";

export class TaskComposer {
  constructor({ onAdd }) {
    this.onAdd = onAdd;
    const submit = (e) => {
      e.preventDefault();
      this.submit();
    };
    this.title = h("input", {
      class: "field",
      type: "text",
      placeholder: "Adicionar nova task…",
      enterkeyhint: "done",
      autocomplete: "off",
    });
    this.category = h("input", {
      class: "field field-small",
      type: "text",
      placeholder: "Categoria (tag)",
      enterkeyhint: "done",
      autocomplete: "off",
    });
    this.addBtn = h(
      "button",
      { class: "btn btn-accent btn-add", type: "submit" },
      h("span", { html: icon("plus", 16, 2.4) }),
      "Adicionar"
    );
    this.el = h(
      "form",
      { class: "composer", onsubmit: submit },
      this.title,
      h("div", { class: "composer-row" }, this.category, this.addBtn)
    );
  }

  submit() {
    const title = this.title.value.trim();
    if (!title) {
      this.title.focus();
      return;
    }
    const category = this.category.value.trim();
    this.title.value = "";
    this.category.value = "";
    this.onAdd(title, category);
  }
}
