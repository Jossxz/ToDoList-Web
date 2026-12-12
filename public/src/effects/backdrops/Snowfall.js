// Tema Natal: neve caindo por cima do app (sem bloquear toques) e uma árvore de Natal
// com luzes piscando no canto, atrás do conteúdo.
import { h, fitCanvas } from "../../core/dom.js";
import { rgba } from "../../core/colors.js";

const MAX_FLAKES = 46;
const ORNAMENTS = ["#FF4757", "#FFD166", "#38BDF8", "#FF70B5", "#A3E635"];

export class Snowfall {
  constructor() {
    this.back = h("canvas", { class: "snow-tree" });
    this.front = h("canvas", { class: "snow-front", "aria-hidden": "true" });
    this.el = h("div", { class: "backdrop backdrop-natal" }, this.back);
    this.flakes = [];
    this.running = false;
    this._t0 = performance.now();
    this._last = this._t0;
    this._onResize = () => this._resize();
  }

  mountFront(parent) {
    parent.append(this.front);
  }

  start() {
    if (this.running) return;
    this.running = true;
    window.addEventListener("resize", this._onResize);
    this._resize();
    this._last = performance.now();
    const loop = (now) => {
      if (!this.running) return;
      this._frame(now);
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this._raf);
    window.removeEventListener("resize", this._onResize);
    this.front.remove();
  }

  _resize() {
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.fctx = fitCanvas(this.front, this.w, this.h);
    this.bctx = fitCanvas(this.back, this.w, this.h);
    while (this.flakes.length < MAX_FLAKES) this.flakes.push(this._newFlake(true));
  }

  _newFlake(anywhere) {
    return {
      x: Math.random() * this.w,
      y: anywhere ? Math.random() * this.h : -6,
      r: 0.8 + Math.random() * 2.2,
      vy: 18 + Math.random() * 38,
      drift: 6 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.5,
    };
  }

  _frame(now) {
    const dt = Math.min(0.05, (now - this._last) / 1000);
    this._last = now;
    const t = (now - this._t0) / 1000;

    const f = this.fctx;
    f.clearRect(0, 0, this.w, this.h);
    for (const fl of this.flakes) {
      fl.y += fl.vy * dt;
      fl.x += Math.sin(t * 1.3 + fl.phase) * fl.drift * dt;
      if (fl.y > this.h + 6) Object.assign(fl, this._newFlake(false));
      f.fillStyle = rgba("#FFFFFF", fl.alpha * 0.35);
      f.beginPath();
      f.arc(fl.x, fl.y, fl.r * 2.1, 0, Math.PI * 2);
      f.fill();
      f.fillStyle = rgba("#FFFFFF", fl.alpha);
      f.beginPath();
      f.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2);
      f.fill();
    }
    this._drawTree(t);
  }

  _drawTree(t) {
    const c = this.bctx;
    const w = this.w;
    const hh = this.h;
    c.clearRect(0, 0, w, hh);
    const scale = Math.max(0.75, Math.min(1.1, w / 420));
    const cx = w - 52 * scale;
    const baseY = hh - 98; // acima da barra de abas

    const poly = (pts, fill) => {
      c.fillStyle = fill;
      c.beginPath();
      c.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
      c.closePath();
      c.fill();
    };

    const potW = 24 * scale;
    const potH = 13 * scale;
    poly([cx - potW * 0.72, baseY - potH, cx + potW * 0.72, baseY - potH, cx + potW * 0.56, baseY, cx - potW * 0.56, baseY], "#5C2A1A");
    c.fillStyle = "#D99B26";
    c.fillRect(cx - potW * 0.65, baseY - potH * 0.62, potW * 1.3, potH * 0.28);

    const tiers = [
      [11, 44, 44, "#123826", "#1E5C3E"],
      [31, 68, 35, "#16452F", "#246E4A"],
      [51, 90, 25, "#1B5439", "#2C8258"],
      [69, 106, 16, "#216344", "#369968"],
    ];
    for (const [bot, top, half, dark, light] of tiers) {
      const yb = baseY - bot * scale;
      const yt = baseY - top * scale;
      poly([cx, yt, cx - half * scale, yb, cx, yb], dark);
      poly([cx, yt, cx, yb, cx + half * scale, yb], light);
    }

    const bulbs = [
      [-24, 18], [-8, 15], [10, 17], [26, 20], [-18, 38], [2, 36], [19, 40],
      [-13, 58], [5, 56], [14, 60], [-7, 77], [8, 79], [0, 93],
    ];
    bulbs.forEach(([bx, by], idx) => {
      const col = ORNAMENTS[idx % ORNAMENTS.length];
      const freq = 2.3 + (idx % 4) * 0.65;
      const glow = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * freq + idx * 0.85));
      const x = cx + bx * scale;
      const y = baseY - by * scale;
      c.fillStyle = rgba(col, 0.35 * glow);
      c.beginPath();
      c.arc(x, y, 5.4 * scale, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = rgba("#FFFDF5", 0.5 + 0.5 * glow);
      c.beginPath();
      c.arc(x, y, 2.6 * scale, 0, Math.PI * 2);
      c.fill();
    });

    const sy = baseY - 113 * scale;
    const pulse = 0.7 + 0.3 * Math.sin(t * 2.2);
    c.fillStyle = rgba("#FFD166", 0.28 * pulse);
    c.beginPath();
    c.arc(cx, sy, 15 * scale, 0, Math.PI * 2);
    c.fill();
    const pts = [];
    for (let k = 0; k < 10; k++) {
      const ang = ((-90 + k * 36) * Math.PI) / 180;
      const rad = (k % 2 === 0 ? 9.5 : 4.2) * scale;
      pts.push(cx + Math.cos(ang) * rad, sy + Math.sin(ang) * rad);
    }
    poly(pts, "#FFD166");
  }
}
