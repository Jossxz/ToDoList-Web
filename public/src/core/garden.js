// Tema Plantação: a lista de tasks vira um jogo (só a lógica, sem desenho).
//
// - Task concluída: uma ação na plantação (planta semente, faz crescer, replanta morta).
// - Task diária concluída: ação extra + rega todas as plantas.
// - Task negativada / diária esquecida: praga ou seca, as plantas perdem vida e podem morrer.
// - A beleza do cenário segue a média de tasks concluídas dos últimos 7 dias
//   e o quanto a plantação está crescida.
import { todayISO, daysAgoISO } from "./dates.js";

export const PLOTS = 12; // 6 canteiros atrás + 6 na frente
export const MAX_STAGE = 4; // 1 semente, 2 broto, 3 botão, 4 florida
export const STAGE_NAMES = ["vazio", "semente", "broto", "botão", "florida"];
export const KINDS = {
  girassol: "Girassol",
  tulipa: "Tulipa",
  margarida: "Margarida",
  lavanda: "Lavanda",
  rosa: "Rosa",
};

const DMG_FAILED = 40;
const DMG_DROUGHT = 22;
const HEAL_GROW = 10;
const HEAL_WATER = 8;

const clamp = (x, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x);
const choice = (arr) => arr[Math.floor(Math.random() * arr.length)];

export class Garden {
  constructor(data) {
    this.data = data;
    let g = data.garden;
    if (!g || typeof g !== "object") g = {};
    let plots = Array.isArray(g.plots) ? g.plots : [];
    plots = plots.slice(0, PLOTS).map((p) => (p && typeof p === "object" ? p : null));
    while (plots.length < PLOTS) plots.push(null);
    g.plots = plots;
    if (!g.days || typeof g.days !== "object") g.days = {};
    data.garden = g;
    this.g = g;
  }

  get plots() {
    return this.g.plots;
  }

  _living() {
    return this.plots.map((p, i) => (p && !p.dead ? i : -1)).filter((i) => i >= 0);
  }

  _empty() {
    return this.plots.map((p, i) => (p === null ? i : -1)).filter((i) => i >= 0);
  }

  _dead() {
    return this.plots.map((p, i) => (p && p.dead ? i : -1)).filter((i) => i >= 0);
  }

  _day() {
    const today = todayISO();
    const days = this.g.days;
    if (!days[today]) {
      days[today] = { done: 0, neg: 0 };
      const keys = Object.keys(days).sort();
      for (const old of keys.slice(0, Math.max(0, keys.length - 30))) delete days[old];
    }
    return days[today];
  }

  _newPlant() {
    return { kind: choice(Object.keys(KINDS)), stage: 1, hp: 100, dead: false };
  }

  onComplete(daily = false) {
    this._day().done += 1;
    const events = [this._growAction()];
    if (daily) {
      events.push(this._growAction());
      for (const i of this._living()) this.plots[i].hp = Math.min(100, this.plots[i].hp + HEAL_WATER);
      events.push({ type: "water", plot: null, text: "Diária: tudo regado!" });
    }
    return events;
  }

  _growAction() {
    const dead = this._dead();
    if (dead.length) {
      const i = choice(dead);
      this.plots[i] = this._newPlant();
      return { type: "plant", plot: i, text: "Replantada" };
    }
    const living = this._living();
    const growable = living.filter((i) => this.plots[i].stage < MAX_STAGE);
    const empty = this._empty();
    if (growable.length && (!empty.length || Math.random() < 0.6)) {
      const low = Math.min(...growable.map((i) => this.plots[i].stage));
      const i = choice(growable.filter((k) => this.plots[k].stage === low));
      const p = this.plots[i];
      p.stage += 1;
      p.hp = Math.min(100, p.hp + HEAL_GROW);
      if (p.stage === MAX_STAGE) return { type: "bloom", plot: i, text: `${KINDS[p.kind]} floriu!` };
      return { type: "grow", plot: i, text: `+ ${STAGE_NAMES[p.stage]}` };
    }
    if (empty.length) {
      const i = choice(empty);
      this.plots[i] = this._newPlant();
      return { type: "plant", plot: i, text: "+ semente" };
    }
    const i = living.reduce((a, b) => (this.plots[b].hp < this.plots[a].hp ? b : a));
    this.plots[i].hp = Math.min(100, this.plots[i].hp + 25);
    return { type: "heal", plot: i, text: "+ vida" };
  }

  onNegative(kind, count = 1) {
    this._day().neg += count;
    let events = [];
    for (let n = 0; n < Math.max(1, count); n++) {
      const living = this._living();
      if (!living.length) {
        events.push({ type: "hurt", plot: null, text: "Nada para murchar..." });
        break;
      }
      if (kind === "daily") {
        events.push({ type: "drought", plot: null, text: "Seca! Diária esquecida" });
        for (const i of living) events = events.concat(this._hurt(i, DMG_DROUGHT, true));
      } else {
        const top = Math.max(...living.map((i) => this.plots[i].stage));
        const i = choice(living.filter((k) => this.plots[k].stage === top));
        events = events.concat(this._hurt(i, DMG_FAILED));
      }
    }
    return events;
  }

  _hurt(i, dmg, quiet = false) {
    const p = this.plots[i];
    p.hp -= dmg;
    if (p.hp <= 0) {
      p.hp = 0;
      p.dead = true;
      return [{ type: "die", plot: i, text: `${KINDS[p.kind]} morreu` }];
    }
    if (p.hp < 45 && p.stage > 1) {
      p.stage -= 1;
      return [{ type: "hurt", plot: i, text: "murchou" }];
    }
    return [{ type: "hurt", plot: i, text: quiet ? "" : "Praga! -vida" }];
  }

  completionRate(days = 7) {
    const start = daysAgoISO(days - 1);
    let done = 0;
    let neg = 0;
    for (const [d, v] of Object.entries(this.g.days)) {
      if (d >= start) {
        done += v.done || 0;
        neg += v.neg || 0;
      }
    }
    return done + neg ? done / (done + neg) : 0.5;
  }

  beauty() {
    const living = this._living();
    const growth = living.reduce((s, i) => s + this.plots[i].stage, 0) / (PLOTS * MAX_STAGE);
    const dead = this._dead().length / PLOTS;
    return clamp(0.55 * this.completionRate() + 0.45 * growth - 0.25 * dead);
  }

  summary() {
    const living = this._living();
    return {
      flowers: living.filter((i) => this.plots[i].stage === MAX_STAGE).length,
      living: living.length,
      dead: this._dead().length,
      beauty: this.beauty(),
    };
  }
}
