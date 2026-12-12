// Fundo do tema Vice City: a imagem da cidade bem sutil atrás do app.
import { h } from "../../core/dom.js";

export class ViceCityBackdrop {
  constructor() {
    this.el = h(
      "div",
      { class: "backdrop backdrop-vice" },
      h("div", { class: "vice-image" }),
      h("div", { class: "vice-glow" })
    );
  }
}
