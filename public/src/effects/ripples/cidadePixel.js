// Cidade Pixel: um quadrado de pixels se expande em degraus (como um anel de 8 bits),
// blocos coloridos pulam do toque e caem com gravidade, e um "+1" sobe e some.
import { clamp01, easeOut, rng } from "./draw.js";

const BLOCKS = ["#FFC94A", "#FFD978", "#9EE7FF", "#E5484D", "#22C55E", "#3B82F6", "#EC4899"];
const P = 4; // tamanho de cada pixel do efeito

function pixelRing(ctx, x, y, r, color, alpha) {
  if (alpha <= 0.01 || r <= 0) return;
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = color;
  const n = Math.max(1, Math.round(r / P));
  const cx = Math.round(x / P) * P;
  const cy = Math.round(y / P) * P;
  // quadrado de blocos com os cantos cortados (anel de 8 bits)
  for (let i = -n + 1; i < n; i++) {
    ctx.fillRect(cx + i * P - P / 2, cy - n * P - P / 2, P, P);
    ctx.fillRect(cx + i * P - P / 2, cy + n * P - P / 2, P, P);
    ctx.fillRect(cx - n * P - P / 2, cy + i * P - P / 2, P, P);
    ctx.fillRect(cx + n * P - P / 2, cy + i * P - P / 2, P, P);
  }
  ctx.globalAlpha = 1;
}

export default {
  duration: 0.9,
  spawn() {
    const rand = rng(Math.random());
    return {
      bits: Array.from({ length: 9 }, () => ({
        vx: (rand() - 0.5) * 220,
        vy: -110 - rand() * 160,
        size: rand() < 0.4 ? P * 2 : P,
        color: BLOCKS[Math.floor(rand() * BLOCKS.length)],
      })),
    };
  },
  draw(ctx, fx, k, theme, age) {
    const { x, y, state } = fx;
    ctx.imageSmoothingEnabled = false;
    // anéis em degraus: o raio cresce de 4 em 4 px
    const steps = (r) => Math.floor(r / P) * P;
    pixelRing(ctx, x, y, steps(6 + easeOut(k) * 48), theme.accent, 1 - k);
    pixelRing(ctx, x, y, steps(4 + easeOut(clamp01((k - 0.12) / 0.88)) * 30), "#9EE7FF", (1 - k) * 0.7);

    // blocos saltando com gravidade
    for (const b of state.bits) {
      const px = x + b.vx * age;
      const py = y + b.vy * age + 0.5 * 600 * age * age;
      ctx.globalAlpha = clamp01(1 - k * k);
      ctx.fillStyle = b.color;
      ctx.fillRect(Math.round(px / P) * P, Math.round(py / P) * P, b.size, b.size);
    }

    // "+1" em pixel subindo
    const a = clamp01(1 - k * 1.2);
    if (a > 0) {
      ctx.globalAlpha = a;
      ctx.fillStyle = theme.accent;
      const ox = Math.round((x + 10) / 2) * 2;
      const oy = Math.round((y - 18 - easeOut(k) * 26) / 2) * 2;
      const q = 2;
      // "+"
      ctx.fillRect(ox, oy + 2 * q, 5 * q, q);
      ctx.fillRect(ox + 2 * q, oy, q, 5 * q);
      // "1"
      ctx.fillRect(ox + 8 * q, oy, q, 5 * q);
      ctx.fillRect(ox + 7 * q, oy + q, q, q);
      ctx.fillRect(ox + 7 * q, oy + 4 * q, 3 * q, q);
    }
    ctx.globalAlpha = 1;
  },
};
