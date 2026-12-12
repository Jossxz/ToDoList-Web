// Ondas do tema em volta de cada toque na tela (substitui o cursor animado do desktop).
// Uma camada <canvas> transparente cobre o app sem bloquear toques; cada toque cria um
// efeito que vive alguns décimos de segundo. Sem toques, nada é desenhado.
import { h, fitCanvas } from "../core/dom.js";
import { RIPPLES, DEFAULT_RIPPLE } from "./ripples/index.js";

const MAX_EFFECTS = 14;

export class TouchRipples {
  constructor() {
    this.canvas = h("canvas", { class: "ripple-layer", "aria-hidden": "true" });
    document.body.append(this.canvas);
    this.effects = [];
    this.themeKey = null;
    this.theme = null;
    this.enabled = true;
    this._raf = null;
    this._resize();
    window.addEventListener("resize", () => this._resize());
    document.addEventListener(
      "pointerdown",
      (e) => {
        if (!this.enabled || (e.pointerType === "mouse" && e.button !== 0)) return;
        this.spawn(e.clientX, e.clientY);
      },
      { capture: true, passive: true }
    );
  }

  setTheme(key, theme) {
    this.themeKey = key;
    this.theme = theme;
  }

  spawn(x, y) {
    if (!this.theme) return;
    const renderer = RIPPLES[this.themeKey] || DEFAULT_RIPPLE;
    this.effects.push({
      x,
      y,
      start: performance.now(),
      renderer,
      theme: this.theme,
      state: renderer.spawn ? renderer.spawn(x, y, this.theme) : {},
    });
    if (this.effects.length > MAX_EFFECTS) this.effects.shift();
    if (!this._raf) this._raf = requestAnimationFrame(() => this._frame());
  }

  _resize() {
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.ctx = fitCanvas(this.canvas, this.w, this.h);
  }

  _frame() {
    this._raf = null;
    const ctx = this.ctx;
    const now = performance.now();
    ctx.clearRect(0, 0, this.w, this.h);
    this.effects = this.effects.filter((fx) => {
      const age = (now - fx.start) / 1000;
      const k = age / fx.renderer.duration;
      if (k >= 1) return false;
      ctx.save();
      ctx.globalCompositeOperation = fx.renderer.blend || "source-over";
      fx.renderer.draw(ctx, fx, k, fx.theme, age);
      ctx.restore();
      return true;
    });
    if (this.effects.length) this._raf = requestAnimationFrame(() => this._frame());
    else ctx.clearRect(0, 0, this.w, this.h);
  }
}
