// Natal: explosão de neve, dourado e vermelho caindo, com um floco girando no centro.
import { ring, disc, easeOut, clamp01, rng, TAU } from "./draw.js";

const COLORS = { snow: "#FFFFFF", gold: "#FFD166", red: "#FF5964" };
const KINDS = ["snow", "snow", "gold", "red"];

function snowflake(ctx, x, y, r, rot, alpha) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  ctx.shadowColor = "#FFFFFF";
  ctx.shadowBlur = 8;
  for (let i = 0; i < 6; i++) {
    ctx.rotate(TAU / 6);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(-r * 0.22, -r * 0.75);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(r * 0.22, -r * 0.75);
    ctx.stroke();
  }
  ctx.restore();
}

export default {
  duration: 1.4,
  spawn() {
    const rand = rng(Math.random());
    return {
      parts: Array.from({ length: 20 }, () => {
        const ang = rand() * TAU;
        const speed = 40 + rand() * 80;
        return {
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 35,
          wob: rand() * TAU,
          size: 1.2 + rand() * 1.8,
          kind: KINDS[Math.floor(rand() * KINDS.length)],
        };
      }),
    };
  },
  draw(ctx, fx, k, theme, age) {
    const { x, y, state } = fx;
    ring(ctx, x, y, 6 + easeOut(k) * 54, "#FFFFFF", (1 - k) * 0.55, 2, 10);
    ring(ctx, x, y, 4 + easeOut(k * 1.2) * 34, theme.accent, (1 - k) * 0.6, 1.6);
    for (const p of state.parts) {
      const px = x + p.vx * age + Math.sin(age * 6 + p.wob) * 6;
      const py = y + p.vy * age + 0.5 * 110 * age * age;
      const life = 1 - k;
      const r = (p.size * life + 0.9) * 1.4;
      const col = COLORS[p.kind];
      disc(ctx, px, py, r * 1.6, col, life * 0.3);
      disc(ctx, px, py, r, col, life * 0.95, 6);
    }
    const sk = clamp01(k / 0.6);
    snowflake(ctx, x, y, 9 * (0.6 + 0.6 * easeOut(sk)), age * 2.2, 1 - easeOut(sk));
  },
};
