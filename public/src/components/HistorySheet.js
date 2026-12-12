// Histórico completo (últimas 100 ações, com data).
import { h } from "../core/dom.js";
import { Sheet } from "./Sheet.js";
import { historyRows } from "./HistoryRows.js";

export class HistorySheet {
  constructor({ onClear }) {
    this.sheet = new Sheet({
      title: "Histórico",
      className: "sheet-tall",
      actions: [h("button", { class: "btn btn-soft btn-small", type: "button", onclick: onClear }, "Limpar")],
    });
    this.list = h("div", { class: "panel-list" });
    this.sheet.body.append(this.list);
  }

  get isOpen() {
    return this.sheet.isOpen;
  }

  open(items) {
    this.render(items);
    this.sheet.open();
  }

  render(items) {
    this.list.replaceChildren(...historyRows(items, true, "Nenhuma ação registrada ainda."));
  }
}
