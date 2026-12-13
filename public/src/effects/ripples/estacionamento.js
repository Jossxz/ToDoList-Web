// Estacionamento: a marcação de uma vaga (tracejado amarelo) se abre em volta do toque,
// moedas em pixel pulam para os lados e um "$" verde sobe e some.
import { clamp01, easeOut, rng } from "./draw.js";

const P = 4;

function dashedBox(ctx, x, y, r, color, alpha) {
  if (alpha <= 0.01 || r <= 0) return;
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = color;
  const n = Math.max(1, Math.round(r / P));
  const cx = Math.round(x / P) * P;
  const cy = Math.round(y / P) * P;
  for (let i = -n; i <= n; i++) {
    if ((i + n) % 2) continue; // tracejado: um bloco sim, um não
    ctx.fillRect(cx + i * P - P / 2, cy - n * P - P / 2, P, P);
    ctx.fillRect(cx + i * P - P / 2, cy + n * P - P / 2, P, P);
    ctx.fillRect(cx - n * P - P / 2, cy + i * P - P / 2, P, P);
    ctx.fillRect(cx + n * P - P / 2, cy + i * P - P / 2, P, P);
  }
  ctx.globalAlpha = 1;
}

function coin(ctx, x, y, spin) {
  // moeda girando: a largura varia com o giro
  const w = Math.max(1, Math.round(Math.abs(Math.cos(spin)) * 3)) * 2;
  const px = Math.round(x / 2) * 2 - w / 2;
  const py = Math.round(y / 2) * 2;
  ctx.fillStyle = "#B8860B";
  ctx.fillRect(px, py, w, 8);
  ctx.fillStyle = "#FFD23F";
  ctx.fillRect(px, py, Math.max(2, w - 2), 6);
  if (w >= 4) {
    ctx.fillStyle = "#FFF1A8";
    ctx.fillRect(px + 2, py + 2, 2, 2);
  }
}

export default {
  duration: 1.0,
  spawn() {
    const rand = rng(Math.random());
    return {
      coins: Array.from({ length: 5 }, () => ({
        vx: (rand() - 0.5) * 200,
        vy: -140 - rand() * 120,
        spin: rand() * 6,
        rate: 8 + rand() * 8,
      })),
    };
  },
  draw(ctx, fx, k, theme, age) {
    const { x, y, state } = fx;
    ctx.imageSmoothingEnabled = false;
    const stepR = (r) => Math.floor(r / P) * P;
    dashedBox(ctx, x, y, stepR(6 + easeOut(k) * 44), "#FFD23F", 1 - k);
    dashedBox(ctx, x, y, stepR(4 + easeOut(clamp01((k - 0.15) / 0.85)) * 24), "#F3F0E0", (1 - k) * 0.6);

    ctx.globalAlpha = clamp01(1 - k * k);
    for (const c of state.coins) {
      coin(ctx, x + c.vx * age, y + c.vy * age + 0.5 * 650 * age * age, c.spin + c.rate * age);
    }

    // "$" verde subindo
    const a = clamp01(1 - k * 1.1);
    if (a > 0) {
      ctx.globalAlpha = a;
      const q = 3;
      const ox = Math.round((x - 4) / q) * q;
      const oy = Math.round((y - 30 - easeOut(k) * 26) / q) * q;
      const glyph = ["0111", "1010", "0110", "0101", "1110"];
      for (const [shadow, color] of [[1, "#0B2A16"], [0, theme.accent]]) {
        ctx.fillStyle = color;
        glyph.forEach((row, gy) =>
          [...row].forEach((b, gx) => b === "1" && ctx.fillRect(ox + gx * q + shadow * 2, oy + gy * q + shadow * 2, q, q))
        );
      }
    }
    ctx.globalAlpha = 1;
  },
};
