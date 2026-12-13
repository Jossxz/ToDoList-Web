// Animação de abertura: um anel se desenha na cor do tema, enche, vira o check de
// "concluído" com partículas; depois entram o nome, a saudação e a barra de carregamento.
// Tocar na tela pula a abertura.
import { h, fitCanvas, easeOutCubic } from "../core/dom.js";
import { blendHex, rgba } from "../core/colors.js";

const DURATION = 2.1;
const FADE_OUT = 0.34;
const BOX_W = 220;
const BOX_H = 160;
const R = 34;

const BURST_COLORS = {
  "Vice City": ["#FF4FA3", "#00F5D4", "#FF70B5"],
  "Gengar": ["#A87BFF", "#FF6B8A", "#BC97FF"],
  "Natal": ["#FFD166", "#FF4757", "#F3FAF5", "#A3E635"],
  "Equipe MIS": ["#2D9CFF", "#55B0FF", "#EAF2FC"],
  "Aurora": ["#5EEAD4", "#8B5CF6", "#3B82F6", "#EC4899"],
  "Plantação": ["#7cc96c", "#ffe27a", "#e8578a", "#f5f3ea"],
  "Cidade Pixel": ["#FFC94A", "#9EE7FF", "#E5484D", "#22C55E", "#3B82F6"],
  "Estacionamento": ["#7CFF6B", "#F7D038", "#F2F0E2", "#D8403A", "#3A6FD8"],
};

function greeting(pending) {
  const hour = new Date().getHours();
  const greet = hour >= 5 && hour < 12 ? "Bom dia" : hour >= 12 && hour < 19 ? "Boa tarde" : "Boa noite";
  const rest = pending === 0 ? "nada pendente" : pending === 1 ? "1 task pendente" : `${pending} tasks pendentes`;
  return `${greet}  ·  ${rest}`;
}

const phase = (e, start, len) => easeOutCubic((e - start) / len);

export class IntroSplash {
  constructor({ themeKey, theme, pending, onDone }) {
    this.t = theme;
    this.onDone = onDone;
    this.closingAt = null;
    this.finished = false;

    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const colors = BURST_COLORS[themeKey] || [theme.accent, theme.accent_hover];
    this.particles = Array.from({ length: 14 }, (_, i) => ({
      ang: (i / 14) * Math.PI * 2 + (rnd() - 0.5) * 0.36,
      dist: 26 + rnd() * 22,
      size: 2 + rnd() * 1.6,
      delay: rnd() * 0.08,
      color: colors[i % colors.length],
    }));

    this.canvas = h("canvas", { class: "intro-logo" });
    this.ctx = fitCanvas(this.canvas, BOX_W, BOX_H);
    this.title = h("div", { class: "intro-title" }, "Tasks");
    this.sub = h("div", { class: "intro-sub" }, greeting(pending));
    this.barFill = h("div", { class: "intro-bar-fill" });
    this.bar = h("div", { class: "intro-bar" }, this.barFill);
    this.card = h("div", { class: "intro-card" }, this.canvas, this.title, this.sub, this.bar);
    this.el = h("div", { class: "intro", onpointerdown: () => this.skip() }, this.card);
    document.body.append(this.el);

    this.start = performance.now();
    this._raf = requestAnimationFrame(() => this._tick());
  }

  skip() {
    if (this.closingAt === null) this._beginClose(performance.now());
  }

  _beginClose(now) {
    this.closingAt = now;
    this.el.classList.add("is-closing");
    try {
      this.onDone();
    } catch {
      /* segue fechando */
    }
  }

  _tick() {
    if (this.finished) return;
    const now = performance.now();
    const e = (now - this.start) / 1000;
    if (this.closingAt === null && e >= DURATION) this._beginClose(now);
    this._draw(e);
    if (this.closingAt !== null && (now - this.closingAt) / 1000 >= FADE_OUT) {
      this._finish();
      return;
    }
    this._raf = requestAnimationFrame(() => this._tick());
  }

  _finish() {
    this.finished = true;
    cancelAnimationFrame(this._raf);
    this.el.remove();
  }

  _draw(e) {
    const t = this.t;
    const ctx = this.ctx;
    const accent = t.accent;
    const pRing = phase(e, 0.1, 0.58);
    const pFill = phase(e, 0.62, 0.22);
    const pCheck = phase(e, 0.78, 0.26);
    const kPop = Math.max(0, Math.min(1, (e - 1.02) / 0.32));
    const scale = 1 + 0.09 * Math.sin(Math.PI * kPop);
    const cx = BOX_W / 2;
    const cy = BOX_H / 2;
    const r = R * scale;
    const w = 4.5 * scale;

    ctx.clearRect(0, 0, BOX_W, BOX_H);

    // brilho difuso atrás do anel
    const gA = Math.min(1, (110 * pRing + 50 * pFill * (0.6 + 0.4 * Math.sin(e * 4))) / 255);
    if (gA > 0) {
      ctx.save();
      ctx.shadowColor = rgba(accent, gA);
      ctx.shadowBlur = 18;
      ctx.strokeStyle = rgba(accent, gA * 0.6);
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // trilho discreto
    ctx.lineWidth = w;
    ctx.strokeStyle = blendHex(t.surface, t.muted, 0.22 * Math.min(1, e / 0.25));
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    // anel sendo desenhado, com pontas arredondadas
    if (pRing > 0.001) {
      ctx.strokeStyle = accent;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pRing);
      ctx.stroke();
      ctx.lineCap = "butt";
    }

    // preenchimento crescendo do centro
    if (pFill > 0.001) {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(cx, cy, r * pFill + (pFill > 0.98 ? w / 2 : 0), 0, Math.PI * 2);
      ctx.fill();
    }

    // check desenhado como um traço contínuo
    if (pCheck > 0.001) {
      const pts = [[cx - 0.4 * r, cy + 0.02 * r], [cx - 0.11 * r, cy + 0.3 * r], [cx + 0.42 * r, cy - 0.28 * r]];
      const seg = [Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]), Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1])];
      let remaining = (seg[0] + seg[1]) * pCheck;
      ctx.strokeStyle = t.accent_fg;
      ctx.lineWidth = 5.2 * scale;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(...pts[0]);
      for (let i = 0; i < 2 && remaining > 0; i++) {
        const k = Math.min(1, remaining / seg[i]);
        const [ax, ay] = pts[i];
        const [bx, by] = pts[i + 1];
        ctx.lineTo(ax + (bx - ax) * k, ay + (by - ay) * k);
        remaining -= seg[i];
      }
      ctx.stroke();
      ctx.lineCap = "butt";
    }

    // partículas saindo do círculo quando o check fecha
    for (const p of this.particles) {
      const k = (e - 1 - p.delay) / 0.7;
      if (!(k > 0 && k < 1)) continue;
      const dist = R + 6 + p.dist * easeOutCubic(k);
      const size = p.size * (1 - 0.75 * k);
      ctx.fillStyle = rgba(p.color, Math.pow(1 - k, 1.3));
      ctx.beginPath();
      ctx.arc(cx + Math.cos(p.ang) * dist, cy + Math.sin(p.ang) * dist, size, 0, Math.PI * 2);
      ctx.fill();
    }

    const kTitle = phase(e, 0.55, 0.45);
    this.title.style.opacity = kTitle;
    this.title.style.transform = `translateY(${10 * (1 - kTitle)}px)`;
    const kSub = phase(e, 0.74, 0.45);
    this.sub.style.opacity = kSub;
    this.sub.style.transform = `translateY(${8 * (1 - kSub)}px)`;
    this.bar.style.opacity = phase(e, 0.35, 0.3);
    let kb = Math.max(0, Math.min(1, (e - 0.4) / (DURATION - 0.55)));
    kb = kb < 0.5 ? 4 * kb ** 3 : 1 - (-2 * kb + 2) ** 3 / 2;
    this.barFill.style.width = `${kb * 100}%`;
  }
}
