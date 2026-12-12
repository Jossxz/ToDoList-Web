// Aurora: ondas com as cores da aurora girando e uma esfera de luz que achata e volta.
import { ring, softDisc, easeOut, local, clamp01, TAU } from "./draw.js";

const COLORS = ["#2DD4BF", "#3B82F6", "#8B5CF6", "#EC4899", "#34D399"];

function auroraStroke(ctx, x, y, rot) {
  if (ctx.createConicGradient) {
    const g = ctx.createConicGradient(rot, x, y);
    COLORS.forEach((c, i) => g.addColorStop(i / COLORS.length, c));
    g.addColorStop(1, COLORS[0]);
    return g;
  }
  const g = ctx.createLinearGradient(x - 60, y - 60, x + 60, y + 60);
  COLORS.forEach((c, i) => g.addColorStop(i / (COLORS.length - 1), c));
  return g;
}

function sphere(ctx, x, y, r, sx, sy, rot, alpha) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  softDisc(ctx, x, y, r * 2.6, "#5EEAD4", 0.35);
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  const body = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  body.addColorStop(0, "#FFFFFF");
  body.addColorStop(0.25, COLORS[Math.floor(rot) % COLORS.length]);
  body.addColorStop(0.65, "#3B82F6");
  body.addColorStop(1, "#8B5CF6");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(165,243,252,0.7)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

export default {
  duration: 1.25,
  blend: "lighter",
  spawn() {
    return { rot: Math.random() * TAU };
  },
  draw(ctx, fx, k, theme, age) {
    const { x, y, state } = fx;
    for (let i = 0; i < 3; i++) {
      const lk = local(k, i * 0.12, 0.76);
      if (lk <= 0 || lk >= 1) continue;
      const r = 10 + easeOut(lk) * (66 + i * 12);
      const stroke = auroraStroke(ctx, x, y, state.rot + age * 3 + i);
      ctx.save();
      ctx.globalAlpha = (1 - lk) * 0.95;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3.2 * (1 - lk) + 1;
      ctx.shadowColor = COLORS[i + 1];
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    ring(ctx, x, y, 6 + easeOut(k) * 30, "#A5F3FC", (1 - k) * 0.4, 6, 18);
    // esfera: achata no toque e volta com um pulinho (mola amortecida)
    const press = -0.32 * Math.exp(-age * 7) * Math.cos(age * 22);
    const fade = 1 - easeOut(clamp01((k - 0.35) / 0.65));
    sphere(ctx, x, y, 11, 1 - press, 1 + press, state.rot + age * 4, fade);
  },
};
