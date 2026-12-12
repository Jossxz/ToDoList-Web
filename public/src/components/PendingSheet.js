// Modo foco: lista compacta das pendentes; tocar numa task conclui.
// (Na versão desktop era a janelinha "overlay" sempre por cima.)
import { h } from "../core/dom.js";
import { Sheet } from "./Sheet.js";

export class PendingSheet {
  constructor({ onComplete }) {
    this.onComplete = onComplete;
    this.sheet = new Sheet({ title: "Pendentes", className: "sheet-focus" });
    this.list = h("div", { class: "focus-list" });
    this.sheet.body.append(this.list);
    this.sheet.footer.append(h("p", { class: "panel-hint center" }, "Toque em uma task para concluir"));
  }

  get isOpen() {
    return this.sheet.isOpen;
  }

  open(tasks) {
    this.render(tasks);
    this.sheet.open();
  }

  close() {
    this.sheet.close();
  }

  render(tasks) {
    this.sheet.setTitle(`Pendentes · ${tasks.length}`);
    this.list.replaceChildren(
      ...tasks.map((task) => {
        const cat = (task.category || "").trim();
        return h(
          "button",
          { class: "focus-item", type: "button", onclick: () => this.onComplete(task.id) },
          h("span", { class: "focus-circle" }),
          h("span", { class: "focus-text" }, task.title),
          cat ? h("span", { class: "focus-tag" }, `#${cat}`) : null
        );
      })
    );
  }
}
