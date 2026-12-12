// Ajudantes pequenos para montar a interface sem framework.

/**
 * h("button", { class: "btn", onclick: fn }, "Texto", outroElemento)
 * Props que começam com "on" viram eventos; "style" aceita objeto; "html" define innerHTML.
 */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, val] of Object.entries(props || {})) {
    if (val === undefined || val === null || val === false) continue;
    if (key.startsWith("on") && typeof val === "function") el.addEventListener(key.slice(2), val);
    else if (key === "class") el.className = val;
    else if (key === "style" && typeof val === "object") {
      for (const [prop, v] of Object.entries(val)) {
        if (prop.startsWith("--")) el.style.setProperty(prop, v);
        else el.style[prop] = v;
      }
    }
    else if (key === "html") el.innerHTML = val;
    else if (key === "dataset") Object.assign(el.dataset, val);
    else if (val === true) el.setAttribute(key, "");
    else el.setAttribute(key, val);
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

export const easeOutCubic = (x) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);

export const smoothstep = (x) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};

/** Ajusta um canvas à densidade de pixels da tela e devolve o contexto já escalado. */
export function fitCanvas(canvas, width, height) {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const w = Math.max(1, Math.round(width * dpr));
  const hh = Math.max(1, Math.round(height * dpr));
  if (canvas.width !== w || canvas.height !== hh) {
    canvas.width = w;
    canvas.height = hh;
  }
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}
