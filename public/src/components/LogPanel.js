// Aba "Log": últimas ações e botões de histórico.
import { h } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { historyRows } from "./HistoryRows.js";

export class LogPanel {
  constructor({ onOpenHistory, onClearHistory }) {
    this.rows = h("div", { class: "panel-list" });
    this.el = h(
      "section",
      { class: "panel" },
      h("h2", { class: "panel-title" }, "Últimas ações"),
      h("div", { class: "panel-card" }, this.rows),
      h(
        "div",
        { class: "panel-buttons" },
        h("button", { class: "btn btn-soft", type: "button", onclick: onOpenHistory }, h("span", { html: icon("history", 16) }), "Ver histórico completo"),
        h("button", { class: "btn btn-ghost-danger", type: "button", onclick: onClearHistory }, h("span", { html: icon("trash", 16) }), "Limpar histórico")
      )
    );
  }

  render(items) {
    this.rows.replaceChildren(...historyRows(items, false, "Nada por aqui ainda."));
  }
}
