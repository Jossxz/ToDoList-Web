// Plantação: onda verde no "solo" e folhas e pétalas voando e girando.
import { ring, softDisc, centerMark, easeOut, rng, TAU } from "./draw.js";

const LEAVES = ["#5fb04f", "#7cc96c", "#a8e07a", "#f4c430", "#e8578a", "#f5f3ea", "#9b7fd4"];

export default {
  duration: 1.2,
  spawn() {
    const rand = rng(Math.random());
    return {
      leaves: Array.from({ length: 10 }, (_, i) => {
        const ang = (i / 10) * TAU + (rand() - 0.5) * 0.5;
        return {
          ang,
          dist: 34 + rand() * 40,
          spin: (rand() - 0.5) * 10,
          size: 4 + rand() * 3,
          color: LEAVES[i < 6 ? i % 3 : 3 + Math.floor(rand() * 4)],
        };
      }),
    };
  },
  draw(ctx, fx, k, theme, age) {
    const { x, y, state } = fx;
    softDisc(ctx, x, y, 14 + easeOut(k) * 30, "#a8e07a", (1 - k) * 0.25);
    ring(ctx, x, y, 8 + easeOut(k) * 56, theme.accent, (1 - k) * 0.85, 2.4 * (1 - k) + 0.8);
    ring(ctx, x, y, 6 + easeOut(k) * 34, "#ffe27a", (1 - k) * 0.5, 1.4);
    const ek = easeOut(k);
    for (const l of state.leaves) {
      const px = x + Math.cos(l.ang) * l.dist * ek;
      const py = y + Math.sin(l.ang) * l.dist * ek + 26 * k * k;
      ctx.save();
      ctx.globalAlpha = 1 - k;
      ctx.translate(px, py);
      ctx.rotate(l.ang + l.spin * age);
      ctx.fillStyle = l.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, l.size, l.size * 0.45, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    centerMark(ctx, x, y, k, theme);
  },
};
