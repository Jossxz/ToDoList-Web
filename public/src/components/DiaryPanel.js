// Aba "Diário": notas do dia (cada nota vira uma task diária recorrente).
import { h } from "../core/dom.js";
import { icon } from "../core/icons.js";

export class DiaryPanel {
  constructor({ onAdd, onRemoveAt, onRemoveQuery }) {
    this.onRemoveAt = onRemoveAt;
    this.input = h("input", { class: "field", type: "text", placeholder: "Nova nota (Enter)…", enterkeyhint: "done", autocomplete: "off" });
    this.removeInput = h("input", { class: "field field-small", type: "text", placeholder: "Remover nota ou #…", enterkeyhint: "done", autocomplete: "off" });
    this.list = h("div", { class: "panel-list" });

    const addForm = h(
      "form",
      {
        class: "diary-form",
        onsubmit: (e) => {
          e.preventDefault();
          const v = this.input.value.trim();
          if (!v) return;
          this.input.value = "";
          onAdd(v);
        },
      },
      this.input,
      h("button", { class: "btn btn-accent btn-square", type: "submit", "aria-label": "Salvar nota", html: icon("plus", 18, 2.4) })
    );
    const removeForm = h(
      "form",
      {
        class: "diary-form",
        onsubmit: (e) => {
          e.preventDefault();
          const v = this.removeInput.value.trim();
          if (v && onRemoveQuery(v)) this.removeInput.value = "";
        },
      },
      this.removeInput,
      h("button", { class: "btn btn-soft-danger", type: "submit" }, "Remover")
    );

    this.el = h(
      "section",
      { class: "panel" },
      h("h2", { class: "panel-title" }, "Diário de hoje"),
      h("p", { class: "panel-hint" }, "Cada nota vira uma task diária, criada de novo todo dia."),
      addForm,
      removeForm,
      h("div", { class: "panel-card" }, this.list)
    );
  }

  render(notes) {
    if (!notes.length) {
      this.list.replaceChildren(h("div", { class: "history-row is-muted" }, "Nenhuma nota hoje."));
      return;
    }
    const items = notes.map((note, idx) => ({ note, idx })).reverse();
    this.list.replaceChildren(
      ...items.map(({ note, idx }) =>
        h(
          "div",
          { class: "diary-item" },
          h("span", { class: "diary-num" }, `${idx + 1}`),
          h("span", { class: "diary-text" }, note),
          h("button", {
            class: "card-btn card-remove",
            type: "button",
            "aria-label": "Remover nota",
            html: icon("close", 15, 2),
            onclick: () => this.onRemoveAt(idx),
          })
        )
      )
    );
  }
}
