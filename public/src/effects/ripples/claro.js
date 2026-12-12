// Claro: duas ondas finas e discretas, como gota na água.
import { ring, softDisc, centerMark, easeOut, local } from "./draw.js";

export default {
  duration: 0.9,
  draw(ctx, fx, k, theme) {
    const { x, y } = fx;
    softDisc(ctx, x, y, 10 + easeOut(k) * 26, theme.accent, (1 - k) * 0.18);
    for (let i = 0; i < 2; i++) {
      const lk = local(k, i * 0.22, 0.75);
      if (lk <= 0 || lk >= 1) continue;
      ring(ctx, x, y, 8 + easeOut(lk) * 46, theme.accent, (1 - lk) * 0.7, 1.8);
    }
    centerMark(ctx, x, y, k, theme, theme.text);
  },
};
