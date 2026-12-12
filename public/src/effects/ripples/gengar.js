// Gengar: ondas de sombra roxa que se espalham e três orbes girando em espiral para fora.
import { blendHex } from "../../core/colors.js";
import { ring, disc, softDisc, centerMark, easeOut, local, TAU } from "./draw.js";

export default {
  duration: 1.15,
  blend: "lighter",
  spawn() {
    return { a0: Math.random() * TAU };
  },
  draw(ctx, fx, k, theme, age) {
    const { x, y, state } = fx;
    // sombra difusa em camadas
    for (let step = 1; step <= 4; step++) {
      const lk = local(k, (step - 1) * 0.08, 0.8);
      if (lk <= 0 || lk >= 1) continue;
      const r = (12 + step * 12) * (0.35 + 0.65 * easeOut(lk)) + Math.sin(age * 9 + step) * 1.2;
      softDisc(ctx, x, y, r, theme.accent, ((5 - step) * 26 / 255) * (1 - lk) * 1.6);
    }
    ring(ctx, x, y, 10 + easeOut(k) * 72, theme.accent_hover, (1 - k) * 0.55, 1.6, 10);
    // orbes
    for (let i = 0; i < 3; i++) {
      const ang = state.a0 + age * 6.5 + (i * TAU) / 3;
      const dist = 15 + easeOut(k) * 52 + Math.sin(age * 9 + i) * 2.4;
      const ox = x + Math.cos(ang) * dist;
      const oy = y + Math.sin(ang) * dist;
      const col = blendHex(theme.accent, "#FF6B8A", i * 0.3);
      const a = 1 - easeOut(local(k, 0.35, 0.65));
      disc(ctx, ox, oy, 3.2 * 1.7, col, a * 0.35, 12);
      disc(ctx, ox, oy, 3.2 * (1 - 0.3 * k), col, a * 0.96);
    }
    centerMark(ctx, x, y, k, theme);
  },
};
