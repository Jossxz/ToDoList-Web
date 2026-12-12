// Equipe MIS: radar — dois arcos girando que abrem, marcas em cruz e uma varredura.
import { ring, centerMark, easeOut, clamp01 } from "./draw.js";

export default {
  duration: 0.95,
  spawn() {
    return { rot: Math.random() * 360 };
  },
  draw(ctx, fx, k, theme, age) {
    const { x, y, state } = fx;
    const deg = state.rot + age * 300;
    const rad = (d) => (d * Math.PI) / 180;
    const rArc = 12 + easeOut(k) * 46;
    const a = 1 - easeOut(clamp01((k - 0.25) / 0.75));

    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = theme.accent_hover;
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    for (const off of [0, 180]) {
      ctx.beginPath();
      ctx.arc(x, y, rArc, rad(deg + off), rad(deg + off + 78));
      ctx.stroke();
    }
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 1.8;
    for (const base of [0, 90, 180, 270]) {
      const r0 = rad(base + deg * 0.25);
      const inner = rArc * 0.62;
      const outer = rArc * 0.82;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(r0) * inner, y + Math.sin(r0) * inner);
      ctx.lineTo(x + Math.cos(r0) * outer, y + Math.sin(r0) * outer);
      ctx.stroke();
    }
    ctx.restore();

    ring(ctx, x, y, easeOut(k) * 84, theme.accent, (1 - k) * 0.5, 1.2, 6);
    ring(ctx, x, y, easeOut(k * 0.8) * 60, theme.accent_hover, (1 - k) * 0.25, 1);
    centerMark(ctx, x, y, k, theme);
  },
};
