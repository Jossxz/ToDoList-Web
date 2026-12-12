// Barra fina de progresso (tasks concluídas / total), com movimento suave.
import { h } from "../core/dom.js";

export class ProgressBar {
  constructor() {
    this.fill = h("div", { class: "progress-fill" });
    this.el = h("div", { class: "progress", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100" }, this.fill);
  }

  set(value, animate = true) {
    const pct = Math.max(0, Math.min(1, value)) * 100;
    this.fill.classList.toggle("no-anim", !animate);
    this.fill.style.width = `${pct}%`;
    this.el.setAttribute("aria-valuenow", String(Math.round(pct)));
  }
}
