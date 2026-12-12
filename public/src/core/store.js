// Regras de negócio das tasks, diário e histórico (sem nada de tela).
import { loadData, saveData } from "./storage.js";
import { todayISO, daysAgoISO } from "./dates.js";
import { Garden } from "./garden.js";
import { resolveTheme } from "./themes.js";

export const FILTER_ALL = "Todas";
export const FILTER_NONE = "Sem tag";

export class TaskStore {
  constructor() {
    this.data = loadData();
    this._prune();
    this.garden = new Garden(this.data);
    this._saveTimer = null;
    this.onGardenEvents = null; // a tela da plantação se inscreve aqui
  }

  // ------------------------------------------------------------ dados
  _prune() {
    const limit = daysAgoISO(14);
    this.data.tasks = this.data.tasks.filter((t) => !(t.done && (t.created_at || "9999") < limit));
    this.data.history = this.data.history.slice(-300);
  }

  get theme() {
    return resolveTheme(this.data.active_theme);
  }

  set theme(key) {
    this.data.active_theme = key;
    this.markDirty();
  }

  markDirty(immediate = false) {
    clearTimeout(this._saveTimer);
    this._saveTimer = null;
    if (immediate) this.flush();
    else this._saveTimer = setTimeout(() => this.flush(), 300);
  }

  flush() {
    clearTimeout(this._saveTimer);
    this._saveTimer = null;
    saveData(this.data);
  }

  _gardenPlay(events) {
    if (events && events.length && this.onGardenEvents) this.onGardenEvents(events);
  }

  log(action, title) {
    this.data.history.push({ action, title, date: todayISO() });
  }

  // ------------------------------------------------------------ consultas
  pending() {
    return this.data.tasks.filter((t) => !t.done);
  }

  visiblePending(filter) {
    const pending = this.pending();
    if (filter === FILTER_ALL) return pending;
    if (filter === FILTER_NONE) return pending.filter((t) => !(t.category || "").trim());
    const f = filter.toLowerCase();
    return pending.filter((t) => (t.category || "").trim().toLowerCase() === f);
  }

  knownCategories() {
    const seen = new Map();
    for (const t of this.data.tasks) {
      const cat = (t.category || "").trim();
      if (cat && !seen.has(cat.toLowerCase())) seen.set(cat.toLowerCase(), cat);
    }
    return [...seen.values()];
  }

  find(id) {
    return this.data.tasks.find((t) => t.id === id) || null;
  }

  progress() {
    const total = this.data.tasks.length;
    const done = total - this.pending().length;
    return total ? done / total : 0;
  }

  historyRows(limit) {
    return this.data.history.slice(-limit).reverse();
  }

  todayNotes() {
    return this.data.diary[todayISO()] || [];
  }

  // ------------------------------------------------------------ tasks
  _addTaskEntry(title, recurringDaily = false, category = "") {
    const today = todayISO();
    const cleanCat = category.trim().replace(/^#+/, "");
    if (recurringDaily && this.data.tasks.some((t) => t.title === title && t.created_at === today && t.recurring_daily)) {
      return null;
    }
    const nextId = this.data.tasks.reduce((m, t) => Math.max(m, t.id || 0), 0) + 1;
    const task = { id: nextId, title, category: cleanCat, done: false, created_at: today, recurring_daily: recurringDaily };
    this.data.tasks.push(task);
    return task;
  }

  addTask(title, category) {
    title = title.trim();
    if (!title) return null;
    const cat = category.trim().replace(/^#+/, "");
    const task = this._addTaskEntry(title, false, cat);
    if (task) {
      this.log("added", cat ? `${title} [${cat}]` : title);
      this.markDirty();
    }
    return task;
  }

  spawnDailyRecurring() {
    const today = todayISO();
    let changed = false;
    const missed = this.data.tasks.filter(
      (t) => t.recurring_daily && !t.done && (t.created_at || "9999") < today && !t.garden_missed
    );
    if (missed.length) {
      for (const t of missed) t.garden_missed = true;
      this._gardenPlay(this.garden.onNegative("daily", missed.length));
      changed = true;
    }
    const known = new Set(this.data.daily_templates.map((tpl) => tpl.title));
    for (const note of this.data.diary[today] || []) {
      if (!known.has(note)) {
        this.data.daily_templates.push({ title: note, last_spawn_date: today });
        known.add(note);
        changed = true;
      }
    }
    for (const tpl of this.data.daily_templates) {
      if (tpl.last_spawn_date !== today) {
        this._addTaskEntry(tpl.title, true);
        tpl.last_spawn_date = today;
        changed = true;
      }
    }
    if (changed) this.markDirty(true);
    return changed;
  }

  completeTask(id) {
    const task = this.find(id);
    if (!task || task.done) return false;
    task.done = true;
    this.log("completed", task.title);
    this._gardenPlay(this.garden.onComplete(!!task.recurring_daily));
    this.markDirty(true);
    return true;
  }

  failTask(id) {
    const task = this.find(id);
    if (!task) return false;
    this.data.tasks = this.data.tasks.filter((t) => t.id !== id);
    this.log("failed", task.title);
    this._gardenPlay(this.garden.onNegative("failed"));
    this.markDirty();
    return true;
  }

  removeTask(id) {
    const task = this.find(id);
    if (!task) return false;
    this.data.tasks = this.data.tasks.filter((t) => t.id !== id);
    this.log("removed", task.title);
    this.markDirty();
    return true;
  }

  // ------------------------------------------------------------ diário
  addDiaryNote(note) {
    note = note.trim();
    if (!note) return false;
    const today = todayISO();
    (this.data.diary[today] ||= []).push(note);
    if (!this.data.daily_templates.some((tpl) => tpl.title === note)) {
      this.data.daily_templates.push({ title: note, last_spawn_date: today });
    }
    this.markDirty();
    return true;
  }

  removeDiaryNoteAt(idx) {
    const today = todayISO();
    const notes = this.data.diary[today] || [];
    if (idx < 0 || idx >= notes.length) return false;
    const [removed] = notes.splice(idx, 1);
    if (!notes.length) delete this.data.diary[today];
    this.data.daily_templates = this.data.daily_templates.filter((tpl) => tpl.title !== removed);
    this.log("removed", `Diário: ${removed}`);
    this.markDirty();
    return true;
  }

  /** Acha a nota pelo número (1, 2...) ou pelo texto. Devolve {idx} ou {error}. */
  findDiaryNote(raw) {
    raw = raw.trim();
    const notes = this.todayNotes();
    if (!notes.length) return { error: "Sem notas hoje" };
    if (/^\d+$/.test(raw)) {
      const pos = parseInt(raw, 10);
      return pos >= 1 && pos <= notes.length ? { idx: pos - 1 } : { error: "Nota não encontrada" };
    }
    const low = raw.toLowerCase();
    const exact = notes.map((n, i) => (n.toLowerCase() === low ? i : -1)).filter((i) => i >= 0);
    if (exact.length) return { idx: exact[exact.length - 1] };
    const partial = notes.map((n, i) => (n.toLowerCase().includes(low) ? i : -1)).filter((i) => i >= 0);
    if (partial.length === 1) return { idx: partial[0] };
    if (partial.length > 1) return { error: "Mais de uma nota encontrada" };
    return { error: "Nota não encontrada" };
  }

  clearHistory() {
    this.data.history.length = 0;
    this.markDirty(true);
  }
}
