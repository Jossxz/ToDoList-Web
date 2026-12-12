// Tela de carregamento ao entrar/sair da Plantação (esconde a montagem do cenário).
import { h, wait } from "../core/dom.js";

export async function withLoadingCover(text, theme, work, minMs) {
  const cover = h(
    "div",
    { class: "loading-cover", style: { background: theme.bg, color: theme.text } },
    h(
      "div",
      { class: "loading-box" },
      h("p", { class: "loading-text" }, text),
      h("div", { class: "loading-bar", style: { background: theme.surface2 } }, h("div", { class: "loading-bar-fill", style: { background: theme.accent } }))
    )
  );
  document.body.append(cover);
  requestAnimationFrame(() => cover.classList.add("is-open"));
  const start = performance.now();
  await wait(80); // deixa a cobertura aparecer antes da troca pesada
  try {
    work();
  } finally {
    const left = minMs - (performance.now() - start);
    if (left > 0) await wait(left);
    cover.classList.remove("is-open");
    setTimeout(() => cover.remove(), 250);
  }
}
