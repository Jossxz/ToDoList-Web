// Vice City: ondas neon do ciano ao rosa, com brilho, e faíscas saindo do toque.
import { blendHex } from "../../core/colors.js";
import { ring, disc, centerMark, easeOut, local, rng, TAU } from "./draw.js";

const CYAN = "#00F5D4";

export default {
  duration: 1.05,
  blend: "lighter",
  spawn() {
    const rand = rng(Math.random());
    return {
      sparks: Array.from({ length: 12 }, (_, i) => ({
        ang: (i / 12) * TAU + (rand() - 0.5) * 0.4,
        dist: 38 + rand() * 54,
        size: 1.8 + rand() * 2.4,
        ratio: rand(),
      })),
    };
  },
  draw(ctx, fx, k, theme) {
    const { x, y, state } = fx;
    for (let i = 0; i < 4; i++) {
      const lk = local(k, i * 0.1, 0.72);
      if (lk <= 0 || lk >= 1) continue;
      const col = blendHex(CYAN, theme.accent, i / 3);
      ring(ctx, x, y, 8 + easeOut(lk) * (70 + i * 10), col, (1 - lk) * 0.95, 2.4 * (1 - lk) + 0.8, 14);
    }
    const sk = easeOut(k / 0.8);
    for (const s of state.sparks) {
      const d = s.dist * sk;
      const px = x + Math.cos(s.ang) * d;
      const py = y + Math.sin(s.ang) * d;
      const col = blendHex(CYAN, theme.accent, s.ratio);
      const a = 1 - k;
      const r = s.size * (1 - 0.6 * k);
      disc(ctx, px, py, r * 1.9, col, a * 0.25);
      ring(ctx, px, py, r * 1.9, col, a * 0.85, 1.4, 8);
    }
    centerMark(ctx, x, y, k, theme);
  },
};
