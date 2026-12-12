// Primitivas de desenho compartilhadas pelas ondas de toque.
import { rgba } from "../../core/colors.js";

export const TAU = Math.PI * 2;

export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const easeOut = (k) => 1 - Math.pow(1 - clamp01(k), 3);
export const easeOutQuart = (k) => 1 - Math.pow(1 - clamp01(k), 4);

/** Progresso local de uma onda escalonada: começa em `delay` e dura `span` (frações do total). */
export const local = (k, delay, span) => (k - delay) / span;

export function ring(ctx, x, y, r, color, alpha, width, glow = 0) {
  if (alpha <= 0.002 || r <= 0) return;
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.5, width);
  if (glow) {
    ctx.shadowColor = color;
    ctx.shadowBlur = glow;
  }
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

export function disc(ctx, x, y, r, color, alpha, glow = 0) {
  if (alpha <= 0.002 || r <= 0) return;
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = color;
  if (glow) {
    ctx.shadowColor = color;
    ctx.shadowBlur = glow;
  }
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Disco com borda esfumaçada (luz difusa). */
export function softDisc(ctx, x, y, r, color, alpha) {
  if (alpha <= 0.002 || r <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.55, rgba(color, alpha * 0.55));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/** O "ponteiro" da versão desktop (anel + ponto) aparece no toque e some. */
export function centerMark(ctx, x, y, k, theme, ringColor = theme.accent_hover) {
  const a = 1 - easeOut(k / 0.55);
  if (a <= 0) return;
  const pop = 1 + 0.35 * Math.sin(Math.PI * clamp01(k / 0.3));
  ring(ctx, x, y, 6.2 * pop, ringColor, a * 0.92, 1.8);
  disc(ctx, x, y, 3.3 * pop, theme.accent, a);
  disc(ctx, x, y, 1.4 * pop, "#FFFFFF", a * 0.9);
}

/** Números pseudo-aleatórios repetíveis por toque. */
export function rng(seed) {
  let s = Math.floor(seed * 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
