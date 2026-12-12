// Linhas do histórico (usadas no Log e na folha de histórico completo).
import { h } from "../core/dom.js";

const MARKS = { completed: "✓", removed: "✕", added: "＋", failed: "−" };

export function historyRows(items, withDate, emptyText) {
  if (!items.length) return [h("div", { class: "history-row is-muted" }, emptyText)];
  return items.map((item) => {
    const act = item.action || "";
    return h(
      "div",
      { class: `history-row${act === "completed" ? "" : " is-muted"}` },
      h("span", { class: `history-mark mark-${act}` }, MARKS[act] || "·"),
      withDate ? h("span", { class: "history-date" }, item.date || "") : null,
      h("span", { class: "history-title" }, item.title || "")
    );
  });
}
