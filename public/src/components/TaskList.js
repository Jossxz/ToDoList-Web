// Lista de cartões: reaproveita os cartões existentes e só mexe no que mudou.
import { h } from "../core/dom.js";
import { TaskCard } from "./TaskCard.js";
import { EmptyState } from "./EmptyState.js";

export class TaskList {
  constructor({ onCheck, onRemove, onFail }) {
    this.handlers = { onCheck, onRemove, onFail };
    this.cards = new Map(); // id -> TaskCard
    this.list = h("div", { class: "task-list" });
    this.empty = new EmptyState();
    this.el = h("section", { class: "task-scroll" }, this.list, this.empty.el);
  }

  /**
   * @param {object[]} tasks tasks visíveis, na ordem
   * @param {object} theme cores do tema
   * @param {boolean} gardenMode mostra o botão de negativar
   * @param {string|null} emptyMessage null = "Tudo em dia" digitando
   */
  render(tasks, theme, gardenMode, emptyMessage) {
    const ids = new Set(tasks.map((t) => t.id));
    for (const [id, card] of this.cards) {
      if (!ids.has(id) && !card.animating) {
        card.el.remove();
        this.cards.delete(id);
      }
    }

    let ref = this.list.firstChild;
    for (const task of tasks) {
      let card = this.cards.get(task.id);
      const isNew = !card;
      if (isNew) {
        card = new TaskCard(this.handlers);
        this.cards.set(task.id, card);
      }
      card.update(task, theme, gardenMode);
      while (ref && ref !== card.el && this._isAnimating(ref)) ref = ref.nextSibling;
      if (card.el === ref) {
        ref = ref.nextSibling;
      } else {
        this.list.insertBefore(card.el, ref);
        if (isNew) card.el.classList.add("is-entering");
      }
    }
    requestAnimationFrame(() => this.list.querySelectorAll(".is-entering").forEach((el) => el.classList.remove("is-entering")));

    if (tasks.length) this.empty.hide();
    else if (emptyMessage) this.empty.showMessage(emptyMessage);
    else this.empty.showTyping();
  }

  _isAnimating(el) {
    for (const card of this.cards.values()) if (card.el === el) return card.animating;
    return false;
  }

  /** Anima a saída e tira o cartão da lista. */
  async retire(card, kind) {
    await card.animateOut(kind);
    card.el.remove();
    if (this.cards.get(card.id) === card) this.cards.delete(card.id);
  }

  /** Atualiza só as cores dos cartões (troca de tema). */
  restyle(theme, gardenMode) {
    for (const card of this.cards.values()) if (card.task && !card.animating) card.update(card.task, theme, gardenMode);
  }
}
