// Liga e desliga o fundo especial de cada tema (Aurora, Vice City, Natal, Cidade Pixel, Estacionamento).
import { AuroraBackdrop } from "./backdrops/AuroraBackdrop.js";
import { ViceCityBackdrop } from "./backdrops/ViceCityBackdrop.js";
import { Snowfall } from "./backdrops/Snowfall.js";
import { PixelCity } from "./backdrops/PixelCity.js";
import { ParkingLot } from "./backdrops/ParkingLot.js";

const FACTORIES = {
  "Aurora": () => new AuroraBackdrop(),
  "Vice City": () => new ViceCityBackdrop(),
  "Natal": () => new Snowfall(),
  "Cidade Pixel": () => new PixelCity(),
  "Estacionamento": () => new ParkingLot(),
};

export class BackdropManager {
  /**
   * @param {HTMLElement} backLayer camada atrás do conteúdo
   * @param {HTMLElement} frontLayer camada na frente do conteúdo (sem toques)
   */
  constructor(backLayer, frontLayer) {
    this.back = backLayer;
    this.front = frontLayer;
    this.current = null;
    this.key = null;
  }

  setTheme(key) {
    if (key === this.key) return;
    this.key = key;
    const old = this.current;
    this.current = null;
    if (old) {
      if (old.stop) old.stop();
      old.el.classList.remove("is-visible");
      setTimeout(() => old.el.remove(), 400);
    }
    const make = FACTORIES[key];
    if (!make) return;
    const bd = make();
    this.current = bd;
    this.back.append(bd.el);
    if (bd.mountFront) bd.mountFront(this.front);
    if (bd.start) bd.start();
    requestAnimationFrame(() => requestAnimationFrame(() => bd.el.classList.add("is-visible")));
  }
}
