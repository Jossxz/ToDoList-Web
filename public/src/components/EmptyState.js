// "Tudo em dia" com efeito de máquina de escrever (ou "Nenhuma task nessa tag").
import { h } from "../core/dom.js";
import {
  EMPTY_TEXT, EMPTY_TYPE_MS, EMPTY_ERASE_MS, EMPTY_HOLD_MS, EMPTY_BLINK_MS, EMPTY_CARET,
} from "../core/settings.js";

export class EmptyState {
  constructor() {
    this.text = h("span", { class: "empty-text" });
    this.el = h("div", { class: "empty-state" }, this.text);
    this._timer = null;
  }

  showTyping() {
    this.el.hidden = false;
    if (this._timer) return;
    this.el.classList.add("is-typing");
    this._len = 1;
    this._dir = 1;
    this._hold = 0;
    this._caret = true;
    this._draw();
    this._timer = setTimeout(() => this._tick(), EMPTY_TYPE_MS);
  }

  showMessage(message) {
    this._stop();
    this.el.hidden = false;
    this.text.textContent = message;
  }

  hide() {
    this._stop();
    this.el.hidden = true;
  }

  _stop() {
    clearTimeout(this._timer);
    this._timer = null;
    this.el.classList.remove("is-typing");
  }

  _draw() {
    this.text.textContent = EMPTY_TEXT.slice(0, this._len) + (this._caret ? EMPTY_CARET : " ");
  }

  _tick() {
    if (this._hold > 0) {
      this._hold -= EMPTY_BLINK_MS;
      this._caret = !this._caret;
      this._draw();
      this._timer = setTimeout(() => this._tick(), EMPTY_BLINK_MS);
      return;
    }
    this._caret = true;
    this._len += this._dir;
    this._draw();
    let delay;
    if (this._len >= EMPTY_TEXT.length) {
      this._dir = -1;
      this._hold = EMPTY_HOLD_MS;
      delay = EMPTY_BLINK_MS;
    } else if (this._len <= 1) {
      this._dir = 1;
      this._hold = EMPTY_HOLD_MS;
      delay = EMPTY_BLINK_MS;
    } else if (this._dir > 0) {
      delay = Math.round(EMPTY_TYPE_MS * (0.7 + Math.random() * 0.6));
    } else {
      delay = EMPTY_ERASE_MS;
    }
    this._timer = setTimeout(() => this._tick(), delay);
  }
}
