// App: junta os componentes, aplica o tema e liga as ações às regras do TaskStore.
import { h } from "../core/dom.js";
import { THEMES, GARDEN_THEME, LIGHT_THEMES } from "../core/themes.js";
import { TaskStore, FILTER_ALL } from "../core/store.js";
import { todayISO } from "../core/dates.js";
import { SHOW_INTRO, GARDEN_HEIGHT, GARDEN_LOADING_MIN_MS } from "../core/settings.js";
import { haptic, onBackButton, onResume, onPause, setStatusBar } from "../core/native.js";
import { handleBack } from "../core/backstack.js";

import { Header } from "./Header.js";
import { ProgressBar } from "./ProgressBar.js";
import { TaskComposer } from "./TaskComposer.js";
import { CategoryFilter } from "./CategoryFilter.js";
import { TaskList } from "./TaskList.js";
import { TabBar } from "./TabBar.js";
import { LogPanel } from "./LogPanel.js";
import { DiaryPanel } from "./DiaryPanel.js";
import { HistorySheet } from "./HistorySheet.js";
import { PendingSheet } from "./PendingSheet.js";
import { GardenView } from "./GardenView.js";
import { IntroSplash } from "./IntroSplash.js";
import { confirmDialog } from "./ConfirmDialog.js";
import { withLoadingCover } from "./LoadingCover.js";

import { TouchRipples } from "../effects/TouchRipples.js";
import { BackdropManager } from "../effects/BackdropManager.js";

export class App {
  constructor(root) {
    this.root = root;
    this.store = new TaskStore();
    this.themeKey = this.store.theme;
    this.t = THEMES[this.themeKey];
    this.filter = FILTER_ALL;
    this.gardenOn = false;
    this.themeBusy = false;
    this.today = todayISO();

    this._build();
    this.ripples = new TouchRipples();
    this.applyTheme(this.themeKey, false);

    this.store.onGardenEvents = (events) => {
      if (this.gardenOn) this.garden.play(events);
    };
    this.store.spawnDailyRecurring();
    this.refreshAll(false);

    if (SHOW_INTRO) {
      this.shell.classList.add("is-hidden");
      new IntroSplash({
        themeKey: this.themeKey,
        theme: this.t,
        pending: this.store.pending().length,
        onDone: () => this.shell.classList.remove("is-hidden"),
      });
    }

    setInterval(() => this._dayCheck(), 60_000);
    onResume(() => this._dayCheck());
    onPause(() => this.store.flush());
    window.addEventListener("pagehide", () => this.store.flush());
    onBackButton(() => handleBack() || this._backToTasks());
  }

  // ------------------------------------------------------------------ montagem
  _build() {
    this.header = new Header({
      theme: this.themeKey,
      onThemeSelect: (key) => this._onThemeSelected(key),
      onFocusMode: () => this._openFocus(),
    });
    this.progress = new ProgressBar();
    this.composer = new TaskComposer({ onAdd: (title, cat) => this._addTask(title, cat) });
    this.categoryFilter = new CategoryFilter({
      onChange: (v) => {
        this.filter = v || FILTER_ALL;
        this.refreshTasks();
      },
      getAccent: () => this.t.accent,
    });
    this.garden = new GardenView(this.store.garden, GARDEN_HEIGHT);
    this.taskList = new TaskList({
      onCheck: (card) => this._completeCard(card),
      onRemove: (card) => this._removeCard(card, "remove"),
      onFail: (card) => this._removeCard(card, "fail"),
    });
    this.logPanel = new LogPanel({
      onOpenHistory: () => this.history.open(this.store.historyRows(100)),
      onClearHistory: () => this._clearHistory(),
    });
    this.diaryPanel = new DiaryPanel({
      onAdd: (note) => this._addDiaryNote(note),
      onRemoveAt: (idx) => this._removeDiaryNote(idx),
      onRemoveQuery: (raw) => this._removeDiaryQuery(raw),
    });
    this.history = new HistorySheet({ onClear: () => this._clearHistory() });
    this.focus = new PendingSheet({ onComplete: (id) => this._completeFromFocus(id) });
    this.tabbar = new TabBar({ onChange: (key) => this._showView(key) });

    this.views = {
      tasks: h("div", { class: "view view-tasks is-active" }, this.composer.el, this.categoryFilter.el, this.garden.el, this.taskList.el),
      log: h("div", { class: "view" }, this.logPanel.el),
      diary: h("div", { class: "view" }, this.diaryPanel.el),
    };
    this.backLayer = h("div", { class: "backdrop-layer", "aria-hidden": "true" });
    this.frontLayer = h("div", { class: "front-layer", "aria-hidden": "true" });
    this.content = h("main", { class: "app-content" }, ...Object.values(this.views));
    this.shell = h(
      "div",
      { class: "app-shell" },
      h("div", { class: "app-top" }, this.header.el, this.progress.el),
      this.content,
      this.tabbar.el
    );
    this.root.append(this.backLayer, this.shell, this.frontLayer);
    this.backdrops = new BackdropManager(this.backLayer, this.frontLayer);
  }

  _showView(key) {
    for (const [k, el] of Object.entries(this.views)) el.classList.toggle("is-active", k === key);
    this.content.scrollTop = 0;
    this.refreshSide();
  }

  _backToTasks() {
    if (this.tabbar.current === "tasks") return false;
    this.tabbar.select("tasks", (k) => this._showView(k));
    return true;
  }

  // ------------------------------------------------------------------ tema
  applyTheme(key, refresh = true) {
    if (!THEMES[key]) return;
    this.themeKey = key;
    this.t = THEMES[key];
    const t = this.t;
    const root = document.documentElement;
    const vars = {
      "--bg": t.bg, "--surface": t.surface, "--surface2": t.surface2, "--text": t.text,
      "--muted": t.muted, "--border": t.border, "--accent": t.accent, "--accent-hover": t.accent_hover,
      "--accent-fg": t.accent_fg, "--danger": t.danger,
    };
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
    root.dataset.theme = key;
    root.classList.toggle("theme-light", LIGHT_THEMES.has(key));
    setStatusBar(t.bg, LIGHT_THEMES.has(key));

    this.header.themeSelector.set(key);
    this.ripples.setTheme(key, t);
    this.backdrops.setTheme(key);
    this.garden.setColors(t.border);
    this._setGardenMode(key === GARDEN_THEME);

    this.store.theme = key;
    if (refresh) this.refreshAll(false);
  }

  _onThemeSelected(key) {
    if (!THEMES[key] || key === this.themeKey || this.themeBusy) return;
    if (key === GARDEN_THEME || this.themeKey === GARDEN_THEME) {
      // entrar/sair da Plantação monta o cenário: uma tela de carregamento cobre a troca
      this.themeBusy = true;
      const entering = key === GARDEN_THEME;
      withLoadingCover(
        entering ? "Preparando a plantação…" : "Saindo da plantação…",
        THEMES[key],
        () => this.applyTheme(key, true),
        GARDEN_LOADING_MIN_MS
      ).finally(() => {
        this.themeBusy = false;
      });
    } else {
      this.applyTheme(key, true);
    }
  }

  _setGardenMode(on) {
    if (on === this.gardenOn) return;
    this.gardenOn = on;
    this.garden.el.hidden = !on;
    if (on) {
      this.garden.start();
      requestAnimationFrame(() => this.garden.draw());
    } else {
      this.garden.stop();
    }
  }

  // ------------------------------------------------------------------ atualizar tela
  _countText() {
    const visible = this.store.visiblePending(this.filter).length;
    const total = this.store.pending().length;
    const word = total === 1 ? "ativa" : "ativas";
    const txt = this.filter !== FILTER_ALL ? `${visible} de ${total} ${word}` : `${total} ${word}`;
    return [txt, total > 0];
  }

  refreshTasks() {
    this.filter = this.categoryFilter.sync(this.store.knownCategories(), this.filter);
    const tasks = this.store.visiblePending(this.filter);
    const emptyMsg = this.filter !== FILTER_ALL ? "Nenhuma task nessa tag" : null;
    this.taskList.render(tasks, this.t, this.gardenOn, emptyMsg);
    const [txt, active] = this._countText();
    this.header.setCount(txt, active);
    this.tabbar.setBadge(this.store.pending().length);
  }

  refreshSide() {
    const view = this.tabbar.current;
    if (view === "log") this.logPanel.render(this.store.historyRows(14));
    if (view === "diary") this.diaryPanel.render(this.store.todayNotes());
    if (this.history.isOpen) this.history.render(this.store.historyRows(100));
  }

  refreshAll(animate = true) {
    this.refreshTasks();
    this.refreshSide();
    this.progress.set(this.store.progress(), animate);
    if (this.focus.isOpen) this.focus.render(this.store.pending());
  }

  _dayCheck() {
    const today = todayISO();
    if (today !== this.today) {
      this.today = today;
      this.store.spawnDailyRecurring();
      this.refreshAll(true);
    }
  }

  // ------------------------------------------------------------------ ações
  _addTask(title, category) {
    if (this.store.addTask(title, category)) {
      this.header.flash("+ Adicionada");
      this.refreshAll(true);
    }
  }

  async _completeCard(card) {
    if (!this.store.completeTask(card.id)) return;
    haptic("MEDIUM");
    this.header.flash("✓ Concluída");
    this.progress.set(this.store.progress(), true);
    await this.taskList.retire(card, "done");
    this.refreshAll(true);
  }

  async _removeCard(card, kind) {
    const ok = kind === "fail" ? this.store.failTask(card.id) : this.store.removeTask(card.id);
    if (!ok) return;
    this.header.flash(kind === "fail" ? "− Negativada" : "Removida");
    this.progress.set(this.store.progress(), true);
    await this.taskList.retire(card, "leave");
    this.refreshAll(true);
  }

  _completeFromFocus(id) {
    if (!this.store.completeTask(id)) return;
    haptic("MEDIUM");
    this.header.flash("✓ Concluída");
    this.refreshAll(true);
    if (!this.store.pending().length) this.focus.close();
  }

  async _openFocus() {
    const pending = this.store.pending();
    if (!pending.length) {
      await confirmDialog({ title: "Sem tarefas pendentes", message: "Não há nenhuma task pendente no momento.", infoOnly: true });
      return;
    }
    this.focus.open(pending);
  }

  _addDiaryNote(note) {
    if (this.store.addDiaryNote(note)) {
      this.header.flash("+ Nota salva");
      this.refreshSide();
    }
  }

  _removeDiaryNote(idx) {
    if (this.store.removeDiaryNoteAt(idx)) {
      this.header.flash("Nota removida");
      this.refreshSide();
    }
  }

  _removeDiaryQuery(raw) {
    const res = this.store.findDiaryNote(raw);
    if (res.error) {
      this.header.flash(res.error);
      return false;
    }
    this._removeDiaryNote(res.idx);
    return true;
  }

  async _clearHistory() {
    if (!this.store.data.history.length) {
      this.header.flash("Histórico já está vazio");
      return;
    }
    const ok = await confirmDialog({
      title: "Limpar histórico",
      message: "Apagar todo o histórico de ações? Essa ação não pode ser desfeita.",
      confirmText: "Apagar",
    });
    if (!ok) return;
    this.store.clearHistory();
    this.header.flash("Histórico limpo");
    this.refreshSide();
  }
}
