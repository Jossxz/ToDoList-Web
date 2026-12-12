// Cenário animado da Plantação (canvas). Toque num canteiro para ver a planta.
import { h, fitCanvas } from "../core/dom.js";
import { blendHex } from "../core/colors.js";
import { PLOTS, KINDS, STAGE_NAMES } from "../core/garden.js";

const PETALS = {
  girassol: "#f4c430",
  tulipa: "#e8578a",
  margarida: "#f5f3ea",
  lavanda: "#9b7fd4",
  rosa: "#d93a4a",
};

const EVENT_COLORS = {
  plant: "#a8e07a", grow: "#a8e07a", bloom: "#ffe27a", heal: "#a8e07a",
  water: "#7ccfff", hurt: "#ff8a6a", die: "#ff6a6a", drought: "#ffb35c",
};

const clamp = (x, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x);
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Polígono suavizado (parecido com o smooth=True do Tk). */
function smoothPath(ctx, pts, closed) {
  const n = pts.length;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  ctx.beginPath();
  if (closed) {
    const start = mid(pts[n - 1], pts[0]);
    ctx.moveTo(...start);
    for (let i = 0; i < n; i++) {
      const m = mid(pts[i], pts[(i + 1) % n]);
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]);
    }
    ctx.closePath();
  } else {
    ctx.moveTo(...pts[0]);
    for (let i = 1; i < n - 1; i++) {
      const m = mid(pts[i], pts[i + 1]);
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]);
    }
    ctx.lineTo(...pts[n - 1]);
  }
}

function oval(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.ellipse((x1 + x2) / 2, (y1 + y2) / 2, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2, 0, 0, Math.PI * 2);
}

export class GardenView {
  constructor(garden, height) {
    this.garden = garden;
    this.height = height;
    this.canvas = h("canvas", { class: "garden-canvas" });
    this.el = h("div", { class: "garden", hidden: true }, this.canvas);
    this.t0 = performance.now();
    this.fx = [];
    this.flash = new Map();
    this.border = "#31493a";
    this.phase = Array.from({ length: PLOTS }, () => Math.random() * 6.28);
    this.running = false;
    this._last = 0;
    this.canvas.addEventListener("click", (e) => this._onTap(e));
  }

  setColors(border) {
    this.border = border;
  }

  start() {
    if (this.running) return;
    this.running = true;
    const loop = (now) => {
      if (!this.running) return;
      if (now - this._last > 45) {
        this._last = now;
        this.draw();
      }
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this._raf);
  }

  play(events) {
    const now = performance.now() / 1000;
    events.forEach((ev, k) => {
      const color = EVENT_COLORS[ev.type] || "#ffffff";
      if (ev.plot !== null && ev.plot !== undefined) this.flash.set(ev.plot, [now + k * 0.12, color]);
      if (ev.text) this.fx.push({ plot: ev.plot, text: ev.text, color, start: now + k * 0.25, dur: 1.6 });
    });
  }

  _layout(W, H) {
    const spots = [];
    for (const [y, x0, x1, s] of [[0.66, 0.13, 0.87, 0.72], [0.92, 0.08, 0.92, 1.0]]) {
      for (let k = 0; k < 6; k++) spots.push([W * (x0 + ((x1 - x0) * k) / 5), H * y, (s * H) / 170]);
    }
    return spots;
  }

  _onTap(e) {
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    let best = null;
    let dist = 1e9;
    this._layout(rect.width, rect.height).forEach(([px, py, s], i) => {
      const d = Math.hypot(x - px, (y - (py - 18 * s)) * 0.8);
      if (d < dist) {
        best = i;
        dist = d;
      }
    });
    if (best === null || dist > 44) return;
    const p = this.garden.plots[best];
    let txt;
    if (!p) txt = "Canteiro vazio";
    else if (p.dead) txt = `${KINDS[p.kind]} morta`;
    else txt = `${KINDS[p.kind]} · ${STAGE_NAMES[p.stage]} · vida ${p.hp}%`;
    this.fx.push({ plot: best, text: txt, color: "#ffffff", start: performance.now() / 1000, dur: 2.0 });
  }

  draw() {
    const W = this.el.clientWidth;
    const H = this.height;
    if (W < 50) return;
    const c = fitCanvas(this.canvas, W, H);
    const t = (performance.now() - this.t0) / 1000;
    const now = performance.now() / 1000;
    const info = this.garden.summary();
    const b = info.beauty;

    const skyTop = blendHex("#4d565f", "#3f86d6", b);
    const skyBot = blendHex("#8a9298", "#bfe6f7", b);
    const horizon = H * 0.46;

    // céu
    const sky = c.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, skyTop);
    sky.addColorStop(1, skyBot);
    c.fillStyle = sky;
    c.fillRect(0, 0, W, horizon + 2);

    // sol (some quando a plantação está feia)
    const sunK = clamp((b - 0.42) / 0.33);
    if (sunK > 0) {
      const sx = W * 0.86;
      const sy = H * 0.2;
      const r = H * 0.1;
      for (const [g, k] of [[2.0, 0.25], [1.5, 0.45]]) {
        c.fillStyle = blendHex(skyTop, "#fff3b0", k * sunK);
        oval(c, sx - r * g, sy - r * g, sx + r * g, sy + r * g);
        c.fill();
      }
      c.fillStyle = blendHex(skyTop, "#ffd84a", sunK);
      oval(c, sx - r, sy - r, sx + r, sy + r);
      c.fill();
    }

    // nuvens
    c.fillStyle = blendHex("#5a6168", "#ffffff", b);
    [[0.13, 6, 1.0], [0.26, 4, 0.8], [0.08, 3, 0.65]].forEach(([y, speed, size], k) => {
      const x = ((W * (0.2 + 0.37 * k) + t * speed) % (W + 160)) - 80;
      const cy = H * y;
      const s = (H / 170) * size;
      for (const [dx, dy, rr] of [[0, 0, 14], [16, -6, 17], [34, 0, 13], [17, 4, 15]]) {
        oval(c, x + dx * s - rr * s, cy + dy * s - rr * s * 0.7, x + dx * s + rr * s, cy + dy * s + rr * s * 0.7);
        c.fill();
      }
    });

    // morros
    const hillFar = blendHex("#6b6b52", "#5fa96b", b);
    const hillNear = blendHex("#5f5c43", "#4f9a4f", b);
    c.fillStyle = hillNear;
    c.fillRect(0, horizon - H * 0.02, W, H);
    c.fillStyle = hillFar;
    smoothPath(c, [[0, horizon], [W * 0.2, horizon - H * 0.12], [W * 0.45, horizon - H * 0.03], [W * 0.7, horizon - H * 0.15], [W, horizon - H * 0.05], [W, horizon + 2], [0, horizon + 2]], true);
    c.fill();
    c.fillStyle = hillNear;
    smoothPath(c, [[0, horizon + 4], [W * 0.3, horizon - H * 0.06], [W * 0.6, horizon + 2], [W * 0.85, horizon - H * 0.07], [W, horizon], [W, horizon + 6], [0, horizon + 6]], true);
    c.fill();

    // campo
    const grass = blendHex("#6e6944", "#4c9443", b);
    c.fillStyle = grass;
    c.fillRect(0, horizon + 3, W, H);
    c.strokeStyle = blendHex("#635e3c", "#438a3b", b);
    c.lineWidth = 1;
    for (let k = 0; k < 5; k++) {
      const y = horizon + 3 + ((H - horizon) * (k + 0.5)) / 5;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(W, y);
      c.stroke();
    }

    // canteiros e plantas (fila de trás primeiro)
    const spots = this._layout(W, H);
    spots.forEach(([x, y, s], i) => {
      this._mound(c, x, y, s);
      const fl = this.flash.get(i);
      if (fl) {
        const age = now - fl[0];
        if (age > 0.9) this.flash.delete(i);
        else if (age >= 0) {
          const rr = (18 + 30 * age) * s;
          c.strokeStyle = blendHex(fl[1], grass, clamp(age / 0.9));
          c.lineWidth = 2;
          oval(c, x - rr, y - rr * 0.45 - 10 * s, x + rr, y + rr * 0.45 - 10 * s);
          c.stroke();
        }
      }
      const p = this.garden.plots[i];
      if (p) this._plant(c, x, y, s, p, t + this.phase[i]);
    });

    // borboletas quando está bonito
    if (b > 0.55 && info.flowers >= 2) {
      const n = Math.min(4, 1 + Math.trunc((b - 0.55) * 8));
      for (let k = 0; k < n; k++) {
        const bx = W * (0.15 + 0.7 * ((Math.sin(t * 0.21 + k * 1.7) + 1) / 2));
        const by = H * (0.52 + 0.12 * Math.sin(t * 0.53 + k * 2.3));
        const flap = (Math.abs(Math.sin(t * 9 + k)) * 5 * H) / 170;
        c.fillStyle = ["#ffd166", "#ff9ecf", "#9fd8ff", "#ffffff"][k % 4];
        oval(c, bx - 5 - flap * 0.3, by - flap, bx, by + 2);
        c.fill();
        oval(c, bx, by - flap, bx + 5 + flap * 0.3, by + 2);
        c.fill();
      }
    }

    // textos flutuando
    c.font = `bold 12px ${FONT}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    this.fx = this.fx.filter((fx) => {
      const age = now - fx.start;
      if (age > fx.dur) return false;
      if (age < 0) return true;
      const k = age / fx.dur;
      let fxX;
      let fxY;
      if (fx.plot === null || fx.plot === undefined) {
        fxX = W / 2;
        fxY = H * 0.36;
      } else {
        const [sx, sy, s] = spots[fx.plot];
        fxX = clamp(sx, 70, W - 70);
        fxY = sy - 46 * s;
      }
      fxY -= 22 * clamp(k * 1.4);
      const fade = clamp((k - 0.6) / 0.4);
      c.fillStyle = blendHex("#000000", skyBot, fade);
      c.fillText(fx.text, fxX + 1, fxY + 1);
      c.fillStyle = blendHex(fx.color, skyBot, fade);
      c.fillText(fx.text, fxX, fxY);
      return true;
    });

    // placar
    let hud = `Plantação  ·  ${info.flowers} flores  ·  ${info.living} vivas`;
    if (info.dead) hud += `  ·  ${info.dead} mortas`;
    c.textAlign = "left";
    c.textBaseline = "top";
    c.fillStyle = "#0d1a10";
    c.fillText(hud, 11, 11);
    c.fillStyle = "#ffffff";
    c.fillText(hud, 10, 10);
    const bw = 90;
    const bx = 10;
    const by = 30;
    c.fillStyle = "#1b2a21";
    c.fillRect(bx, by, bw, 6);
    c.fillStyle = blendHex("#d9664c", "#7cc96c", b);
    c.fillRect(bx, by, bw * b, 6);
    c.font = `bold 11px ${FONT}`;
    c.textBaseline = "middle";
    c.fillStyle = "#ffffff";
    c.fillText(`Beleza ${Math.round(b * 100)}%`, bx + bw + 8, by + 3);
  }

  _mound(c, x, y, s) {
    const w = 25 * s;
    const hh = 7 * s;
    c.fillStyle = "#5a3d26";
    oval(c, x - w, y - hh, x + w, y + hh);
    c.fill();
    c.fillStyle = "#6e4b2f";
    oval(c, x - w * 0.8, y - hh * 0.9, x + w * 0.8, y + hh * 0.3);
    c.fill();
  }

  _plant(c, x, y, s, p, t) {
    const baseY = y - 2 * s;
    c.lineCap = "round";
    if (p.dead) {
      const hgt = 34 * s;
      c.strokeStyle = "#6b4f33";
      c.lineWidth = Math.max(1, 2.5 * s);
      smoothPath(c, [[x, baseY], [x + 5 * s, baseY - hgt * 0.55], [x + 15 * s, baseY - hgt * 0.35]], false);
      c.stroke();
      c.fillStyle = "#7a6a55";
      oval(c, x + 12 * s, baseY - hgt * 0.4, x + 21 * s, baseY - hgt * 0.22);
      c.fill();
      return;
    }
    const hp = p.hp / 100;
    const stage = p.stage;
    const hgt = [0, 0.22, 0.5, 0.78, 1.0][stage] * 70 * s * (0.85 + 0.15 * hp);
    const sway = ((Math.sin(t * 1.6) * 2.2 * s * stage) / 4) + (1 - hp) * 7 * s;
    const tx = x + sway;
    const ty = baseY - hgt;
    const leaf = blendHex("#5fb04f", "#a8903f", 1 - hp);
    const stem = blendHex("#3f8a3a", "#8a7638", 1 - hp);
    c.strokeStyle = stem;
    c.lineWidth = Math.max(1, 3 * s);

    if (stage === 1) {
      c.beginPath();
      c.moveTo(x, baseY);
      c.lineTo(tx, ty);
      c.stroke();
      this._leaf(c, tx, ty, -7 * s, leaf, s);
      this._leaf(c, tx, ty, 7 * s, leaf, s);
      return;
    }
    smoothPath(c, [[x, baseY], [x + sway * 0.3, baseY - hgt * 0.5], [tx, ty]], false);
    c.stroke();
    const pairs = stage === 2 ? 1 : 2;
    for (let k = 0; k < pairs; k++) {
      const f = 0.35 + 0.3 * k;
      const size = (stage > 2 ? 13 : 10) * s;
      this._leaf(c, x + sway * f, baseY - hgt * f, -size, leaf, s);
      this._leaf(c, x + sway * f, baseY - hgt * f, size, leaf, s);
    }
    if (stage === 2) {
      this._leaf(c, tx, ty, -6 * s, leaf, s);
      this._leaf(c, tx, ty, 6 * s, leaf, s);
      return;
    }
    const petal = blendHex(PETALS[p.kind], "#8a7a5a", (1 - hp) * 0.6);
    if (stage === 3) {
      const r = 5.5 * s;
      c.fillStyle = petal;
      oval(c, tx - r, ty - r * 1.6, tx + r, ty + r * 0.4);
      c.fill();
      c.fillStyle = leaf;
      smoothPath(c, [[tx - r, ty], [tx, ty - r * 0.6], [tx + r, ty], [tx, ty + r * 0.8]], true);
      c.fill();
      return;
    }
    this._flower(c, tx, ty, s, p.kind, petal, t);
  }

  _leaf(c, x, y, dx, color, s) {
    c.fillStyle = color;
    smoothPath(c, [[x, y], [x + dx * 0.5, y - 6 * s], [x + dx, y - 1 * s], [x + dx * 0.5, y + 3 * s]], true);
    c.fill();
  }

  _flower(c, x, y, s, kind, petal, t) {
    s *= 1.3;
    c.fillStyle = petal;
    if (kind === "tulipa") {
      const r = 8 * s;
      smoothPath(c, [[x - r, y - r * 0.6], [x - r * 0.4, y - r * 0.1], [x, y - r * 0.9], [x + r * 0.4, y - r * 0.1], [x + r, y - r * 0.6], [x + r * 0.7, y + r * 0.7], [x - r * 0.7, y + r * 0.7]], true);
      c.fill();
      return;
    }
    if (kind === "lavanda") {
      for (let k = 0; k < 6; k++) {
        const r = (3.2 - k * 0.25) * s;
        oval(c, x - r, y - k * 4 * s - r, x + r, y - k * 4 * s + r);
        c.fill();
      }
      return;
    }
    if (kind === "rosa") {
      for (const [r, k] of [[8, 0], [6, 0.18], [3.8, 0.35]]) {
        c.fillStyle = blendHex(petal, "#5a0f1a", k);
        oval(c, x - r * s, y - r * s, x + r * s, y + r * s);
        c.fill();
      }
      return;
    }
    const n = kind === "girassol" ? 11 : 8;
    const R = (kind === "girassol" ? 8.5 : 7.5) * s;
    const pr = (kind === "girassol" ? 3.6 : 3.0) * s;
    const spin = Math.sin(t * 0.8) * 0.08;
    for (let k = 0; k < n; k++) {
      const a = (2 * Math.PI * k) / n + spin;
      const px = x + Math.cos(a) * R * 0.75;
      const py = y + Math.sin(a) * R * 0.75;
      oval(c, px - pr, py - pr, px + pr, py + pr);
      c.fill();
    }
    const cr = (kind === "girassol" ? 4.6 : 3.2) * s;
    c.fillStyle = kind === "girassol" ? "#6b3e1e" : "#f2c230";
    oval(c, x - cr, y - cr, x + cr, y + cr);
    c.fill();
  }
}
