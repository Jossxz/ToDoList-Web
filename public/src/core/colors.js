// Funções de cor: conversão, mistura e cor das tags.
import { CATEGORY_PALETTE } from "./themes.js";

const rgbCache = new Map();

export function hexToRgb(hex) {
  let v = rgbCache.get(hex);
  if (!v) {
    const n = parseInt(hex.replace("#", ""), 16);
    v = [n >> 16, (n >> 8) & 255, n & 255];
    rgbCache.set(hex, v);
  }
  return v;
}

export function blendHex(c1, c2, t) {
  t = Math.max(0, Math.min(1, t));
  const a = hexToRgb(c1);
  const b = hexToRgb(c2);
  const out = a.map((x, i) => Math.trunc(x + (b[i] - x) * t));
  return "#" + out.map((x) => x.toString(16).padStart(2, "0")).join("");
}

export function rgba(hex, alpha) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha))})`;
}

export function categoryColor(category, fallback) {
  const cat = (category || "").trim().toLowerCase();
  if (!cat) return fallback;
  let digest = 0;
  [...cat].forEach((ch, idx) => { digest += (idx + 1) * ch.codePointAt(0); });
  return CATEGORY_PALETTE[digest % CATEGORY_PALETTE.length];
}
