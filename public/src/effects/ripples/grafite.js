// Grafite: três anéis de destaque pulsando para fora, com halo suave.
import { ring, centerMark, easeOut, local } from "./draw.js";

export default {
  duration: 0.85,
  draw(ctx, fx, k, theme) {
    const { x, y } = fx;
    for (let i = 0; i < 3; i++) {
      const lk = local(k, i * 0.14, 0.7);
      if (lk <= 0 || lk >= 1) continue;
      const r = 6 + easeOut(lk) * (58 + i * 8);
      if (i === 0) ring(ctx, x, y, r * 1.08, theme.accent, (1 - lk) * 0.35, 4, 12);
      ring(ctx, x, y, r, i === 0 ? theme.accent_hover : theme.accent, (1 - lk) * 0.9, 2.6 * (1 - lk) + 0.6);
    }
    centerMark(ctx, x, y, k, theme);
  },
};
