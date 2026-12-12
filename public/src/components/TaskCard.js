// Cartão de uma task: círculo de concluir, título, tag, "diária", negativar (Plantação) e remover.
import { h, wait } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { blendHex, categoryColor } from "../core/colors.js";

export class TaskCard {
  constructor({ onCheck, onRemove, onFail }) {
    this.task = null;
    this.animating = false;

    this.check = h("button", { class: "card-check", type: "button", "aria-label": "Concluir", html: icon("check", 14, 3) });
    this.title = h("span", { class: "card-title" });
    this.badge = h("span", { class: "card-badge" });
    this.daily = h("span", { class: "card-daily" }, "diária");
    this.fail = h("button", { class: "card-btn card-fail", type: "button", "aria-label": "Negativar", html: icon("minus", 16, 2.4) });
    this.remove = h("button", { class: "card-btn card-remove", type: "button", "aria-label": "Remover", html: icon("close", 15, 2) });

    this.check.addEventListener("click", () => !this.animating && onCheck(this));
    this.remove.addEventListener("click", () => !this.animating && onRemove(this));
    this.fail.addEventListener("click", () => !this.animating && onFail(this));

    this.el = h(
      "article",
      { class: "card" },
      h(
        "div",
        { class: "card-inner" },
        this.check,
        h("div", { class: "card-text" }, h("span", { class: "card-title-wrap" }, this.title), h("div", { class: "card-meta" }, this.badge, this.daily)),
        this.fail,
        this.remove
      )
    );
  }

  get id() {
    return this.task ? this.task.id : null;
  }

  update(task, theme, gardenMode) {
    this.task = task;
    if (this.title.textContent !== task.title) this.title.textContent = task.title;
    const cat = (task.category || "").trim();
    if (cat) {
      const accent = categoryColor(cat, theme.accent);
      this.badge.textContent = `#${cat}`;
      this.badge.style.background = blendHex(theme.surface2, accent, 0.22);
      this.badge.style.color = blendHex(theme.text, accent, 0.45);
      this.badge.hidden = false;
    } else {
      this.badge.hidden = true;
    }
    this.daily.hidden = !task.recurring_daily;
    this.el.classList.toggle("has-meta", !!cat || !!task.recurring_daily);
    this.fail.hidden = !gardenMode;
  }

  /**
   * Concluir: o círculo enche, o texto é riscado e some enquanto o cartão fecha.
   * Remover/negativar: o conteúdo some enquanto o cartão fecha.
   */
  async animateOut(kind) {
    this.animating = true;
    const el = this.el;
    el.classList.add(kind === "done" ? "is-done" : "is-leaving");
    await wait(kind === "done" ? 380 : 140);
    const height = el.offsetHeight;
    const anim = el.animate(
      [
        { height: `${height}px`, marginBottom: "8px", opacity: 1 },
        { height: "0px", marginBottom: "0px", opacity: 0 },
      ],
      { duration: kind === "done" ? 320 : 280, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" }
    );
    try {
      await anim.finished;
    } catch {
      /* animação cancelada */
    }
  }
}
