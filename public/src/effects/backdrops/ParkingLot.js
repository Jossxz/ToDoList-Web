// Tema Estacionamento: um complexo de estacionamentos em visão isométrica, no estilo dos
// jogos de construção e simulação dos anos 90. Pátios lotados de carros cartunescos com
// contorno escuro, canteiros elevados com pinheiros, calçadão de pedra, postes, outdoors
// e gente andando na calçada. No pátio principal os carros entram pela cancela, procuram
// vaga, estacionam e saem pagando na cabine ("+$" sobe e o caixa do painel aumenta).
//
// Desenho: tudo em baixa resolução (1 pixel da cena = 2 px na tela), com polígonos
// preenchidos linha a linha, sem suavização. O que não se mexe é desenhado uma vez em
// duas camadas fixas (atrás e na frente da avenida); a cada quadro (~15 por segundo)
// só se redesenham o pátio principal, os carros andando, as pessoas e os postes.
import { h } from "../../core/dom.js";

const PX = 2;
const FPS = 15;
const TABBAR = 62;
const TW = 16; // largura do losango do chão
const TH = 8; // altura do losango do chão
const ZH = 12; // pixels de altura por unidade de z

const PAL = {
  grass: ["#4FA03A", "#47963A", "#5DB246"],
  asphalt: ["#6D7194", "#666A8B"],
  street: ["#5A5D78", "#55586F"],
  walk: ["#BBB2A8", "#A89F96"],
  plaza: ["#B3A49E", "#9C8E88"],
  slot: "#E6D04A",
  white: "#F2F0E2",
  outline: "#1C1B26",
};
const CAR_COLORS = [
  "#E0443C", "#3C78E0", "#2FAE52", "#F08A2C", "#E255A0", "#F2F2F2", "#9257D8",
  "#22B0C4", "#F2CC2E", "#7FD13B", "#C0C4D0", "#FF7A6B", "#4AD0B0",
];
const SHIRTS = ["#E0443C", "#3C78E0", "#2FAE52", "#F2CC2E", "#E255A0", "#F2F2F2", "#9257D8", "#F08A2C"];
const PANTS = ["#2A2F45", "#3A3A3A", "#4A3424", "#1F3A68"];
const SKINS = ["#F1C27D", "#E0AC69", "#C68642", "#8D5524", "#FFDBAC"];

export class ParkingLot {
  constructor() {
    this.canvas = h("canvas", { class: "pixel-canvas" });
    this.el = h("div", { class: "backdrop backdrop-parking" }, this.canvas);
    this.running = false;
    this._onResize = () => this._resize();
    let seed = 4242;
    this.rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    this.money = 1250;
    this.shown = this.money;
    this.pops = [];
  }

  start() {
    if (this.running) return;
    this.running = true;
    window.addEventListener("resize", this._onResize);
    this._resize();
    this._last = performance.now();
    this._acc = 0;
    const loop = (now) => {
      if (!this.running) return;
      this._raf = requestAnimationFrame(loop);
      const dt = Math.min(0.25, (now - this._last) / 1000);
      this._last = now;
      this._acc += dt;
      if (this._acc < 1 / FPS) return;
      const step = this._acc;
      this._acc = 0;
      this._update(step);
      this._draw(now / 1000);
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this._raf);
    window.removeEventListener("resize", this._onResize);
  }

  // mundo (x, y em casas; z em andares) -> tela
  P(x, y, z = 0) {
    return [this.ox + ((x - y) * TW) / 2, this.oy + ((x + y) * TH) / 2 - z * ZH];
  }

  _onScreen(x, y, margin = 24) {
    const [sx, sy] = this.P(x, y);
    return sx > -margin && sx < this.lw + margin && sy > -margin && sy < this.lh + margin * 2;
  }

  // ------------------------------------------------------------------ montagem
  _resize() {
    const w = window.innerWidth;
    const hh = window.innerHeight;
    this.lw = Math.ceil(w / PX);
    this.lh = Math.ceil(hh / PX);
    this.canvas.width = this.lw;
    this.canvas.height = this.lh;
    this.canvas.style.width = `${this.lw * PX}px`;
    this.canvas.style.height = `${this.lh * PX}px`;
    this.ctx = this.canvas.getContext("2d");
    this.ctx.imageSmoothingEnabled = false;

    // pátio principal (animado). A avenida corre ao longo de x, de y = 0 a 2.
    const S = 0;
    this.S = S;
    const nSlots = Math.max(4, Math.min(10, Math.floor(this.lw / (TW / 2) - 7 - 5.6)));
    this.E0 = 0; // faixa de entrada
    this.slotX0 = 2.2;
    this.E1 = this.slotX0 + nSlots + 1.2; // faixa de saída
    this.lotX0 = -0.6;
    this.lotX1 = this.E1 + 1.6;
    this.VR = Math.ceil(this.lotX1) + 2; // rua lateral (ao longo de y), à direita do pátio
    const cx = (this.lotX0 + this.lotX1) / 2;
    this.ox = 0;
    this.oy = 0;
    const [px, py] = this.P(cx, S - 4);
    const groundY = (hh - TABBAR) / PX;
    this.ox = Math.round(this.lw / 2 - px);
    this.oy = Math.round(groundY - 105 - py);

    const r = this.rnd;
    const keep = this.slots && this.slots.length === nSlots * 2 ? this.slots : null;
    this.slots = [];
    for (const row of ["A", "B"]) {
      for (let i = 0; i < nSlots; i++) {
        const prev = keep && keep[this.slots.length];
        this.slots.push({
          row,
          x: this.slotX0 + i + 0.5,
          y: row === "A" ? S - 6 : S - 2,
          car: prev ? prev.car : r() < 0.65 ? this._newCar() : null,
          reserved: false,
        });
      }
    }

    this.range = Math.ceil((this.lw / TW + this.lh / TH) * 1.1) + 4;
    this._layout();

    if (!this.cars) {
      this.cars = [];
      for (let i = 0; i < 3; i++) {
        const c = this._streetCar(r() < 0.5 ? 1 : -1);
        c.x = cx + (r() - 0.5) * this.range * 0.8;
        this.cars.push(c);
      }
      this.timer = 1;
    }
    if (!this.people) {
      this.people = [];
      for (let i = 0; i < Math.max(8, Math.floor(this.lw / 14)); i++) this.people.push(this._newPerson(true));
    }
    this.gateIn = this.gateIn || 0;
    this.gateOut = this.gateOut || 0;
    this._buildStatic();
  }

  // centro comercial em volta do pátio principal: lojas com toldos e letreiros, prédios de
  // escritórios, um shopping, casinhas com quintal, poucos estacionamentos, praças e postes
  _layout() {
    const r = this.rnd;
    const S = this.S;
    const cx = Math.round((this.lotX0 + this.lotX1) / 2);
    const R = this.range;
    const VR = this.VR;
    const L0 = Math.floor(this.lotX0);
    const pick = (list) => list[Math.floor(r() * list.length)];
    this.lots = []; // retângulos de asfalto: {x0, x1, y0, y1}
    this.decoCars = [];
    this.lines = []; // linhas amarelas das vagas decorativas
    this.props = [];

    const bermRow = (x0, x1, y, d = 0.9) => {
      this.props.push({ type: "berm", x: x0, y, w: x1 - x0, d });
      for (let x = x0 + 0.5; x < x1; x += 1.1) this.props.push({ type: "pine", x: x + (r() - 0.5) * 0.2, y: y + d / 2, z: 0.3, s: 0.85 + r() * 0.35 });
    };

    // estacionamento pequeno: 2 fileiras de vagas e um corredor
    const addLot = (x0, x1, top, aisleFirst) => {
      const rowsY = aisleFirst ? [top + 2, top + 4] : [top, top + 2];
      const aisleY = aisleFirst ? top : top + 4;
      this.lots.push({ x0, x1, y0: top, y1: top + 6 });
      for (const ry of rowsY) {
        for (let x = x0; x <= x1; x++) {
          this.lines.push({ x, y0: ry, y1: ry + 2 });
          if (x === x1 || !this._onScreen(x + 0.5, ry + 1, 40)) continue;
          if (r() < 0.75) {
            const towardAisle = ry < aisleY ? 1 : -1;
            this.decoCars.push(Object.assign(this._newCar(), { x: x + 0.5, y: ry + 1, hx: 0, hy: towardAisle }));
          }
        }
      }
    };

    const FACADES = ["#F2E3C6", "#E8C9D8", "#CFE3F0", "#D8EBC8", "#F4D2B0", "#E6D7F2", "#F7EFA8"];
    const AWNINGS = ["#E0443C", "#2FAE52", "#3C78E0", "#F08A2C", "#E255A0", "#9257D8"];
    const OFFICES = ["#A9B8C8", "#C8C0B0", "#8FA3B8", "#D0D4DA", "#B8C9B0", "#C9A99A"];
    const NAMES = ["CAFE", "PIZZA", "BOOKS", "TOYS", "BANK", "SHOP", "FLORA", "BURGER", "DONUT", "GYM", "TECH", "MODA"];
    const HOUSES = [
      ["#E8D8B0", "#C9B58C", "#C0503A", "#93372A"],
      ["#D9E4EC", "#B3C2CF", "#3F6E9E", "#2F5578"],
      ["#F0E0C8", "#D2BE9F", "#5E8A3A", "#476B2B"],
      ["#F2D7D0", "#D4B4AC", "#7A4A8E", "#5C376C"],
    ];
    const fitName = (w) => {
      const maxLetters = Math.floor(((w - 0.5) * 8 + 1) / 4);
      const ok = NAMES.filter((n) => n.length <= maxLetters);
      return pick(ok.length ? ok : ["GYM"]);
    };
    const shop = (x, y, w, d) => ({ type: "shop", x, y, w, d, h: 1.0 + r() * 0.4, c: pick(FACADES), awn: pick(AWNINGS), sign: fitName(w) });
    const office = (x, y, w, d) => ({
      type: "office", x, y, w, d, h: 1.6 + r() * 1.9, c: pick(OFFICES), seed: Math.floor(r() * 1e6),
      sign: r() < 0.18 && w >= 3 ? pick(["BANK", "HOTEL", "CORP"]) : null,
    });
    const house = (x, y) => ({ type: "house", x, y, w: 2, d: 2, c: pick(HOUSES) });
    const tree = (x, y) => this.props.push({ type: "tree", x, y, s: 0.9 + r() * 0.3 });

    // fileira de construções ao longo de x; nos vãos entram árvores
    const row = (x0, x1, y, d, make, gapChance = 0.3) => {
      let x = x0;
      while (x < x1 - 1.5) {
        const w = Math.min(x1 - x, 2 + Math.floor(r() * 2));
        if (w < 2) break;
        if (this._onScreen(x + w / 2, y + d / 2, 140)) this.props.push(make(x, y, w, d));
        x += w;
        if (r() < gapChance) {
          if (this._onScreen(x + 0.5, y + d / 2, 60)) tree(x + 0.5, y + d - 0.6);
          x += 1;
        }
      }
    };

    // --- atrás do pátio principal: canteiro, calçadão, lojas e escritórios
    bermRow(L0 - 0.5, Math.ceil(this.lotX1) + 0.5, S - 8 + 0.05);
    row(cx - R, VR - 1, S - 13, 3, shop, 0.2);
    for (let y = S - 19; y > S - R - 4; y -= 6) {
      row(cx - R, VR - 1, y, 4, (x, yy, w, d) => {
        const k = r();
        if (k < 0.5) return office(x, yy, w, d);
        if (k < 0.75) return shop(x, yy + 1, w, d - 1);
        return house(x, yy + 1);
      }, 0.5);
    }

    // --- à esquerda: praça, lojas viradas para a avenida e escritórios atrás
    for (let y = S - 7.5; y < S - 1.5; y += 1.3) this.props.push({ type: "pine", x: this.lotX0 - 1.4, y, z: 0, s: 0.9 });
    row(cx - R, L0 - 7, S - 4, 3, shop, 0.25);
    row(cx - R, L0 - 7, S - 10, 4, (x, yy, w, d) => (r() < 0.6 ? office(x, yy, w, d) : house(x, yy + 1)), 0.5);

    // --- à direita da rua lateral: um estacionamento pequeno, o shopping e mais lojas
    addLot(VR + 3, VR + 11, S - 7, false);
    const mallX = VR + 12;
    if (this._onScreen(mallX + 3.5, S - 4, 160)) this.props.push({ type: "shop", mall: true, x: mallX, y: S - 7, w: 7, d: 5, h: 1.6, c: "#EDE6DA", awn: "#E0443C", sign: "SHOPPING" });
    row(mallX + 8, cx + R, S - 5, 3, shop, 0.3);
    for (let y = S - 13; y > S - R - 4; y -= 6) {
      row(VR + 3, cx + R, y, 4, (x, yy, w, d) => (r() < 0.6 ? office(x, yy, w, d) : shop(x, yy + 1, w, d - 1)), 0.5);
    }

    // --- do outro lado da avenida: casinhas com quintal, árvores e um estacionamento pequeno
    const sx0 = cx + 5;
    const sx1 = cx + 13;
    addLot(sx0, sx1, S + 4, true);
    for (let y = S + 4; y < S + R; y += 4) {
      for (let x = cx - R; x < cx + R; x += 4) {
        const inLot = y < S + 11 && x + 3 > sx0 && x < sx1 + 1;
        if (inLot || !this._onScreen(x + 1, y + 1, 80)) continue;
        if (r() < 0.82) this.props.push(house(x, y + 0.5));
        tree(x + 2.9, y + 1.2 + r() * 0.8);
        if (r() < 0.5) tree(x + 0.4, y + 3.3);
      }
    }

    this.plazas = [
      { x0: cx - R, x1: VR - 1, y0: S - 10, y1: S - 8 }, // calçadão das lojas de trás
      { x0: L0 - 6, x1: L0 - 1, y0: S - 8, y1: S - 1 }, // praça à esquerda
      { x0: mallX - 0.5, x1: mallX + 8, y0: S - 2, y1: S - 1 }, // entrada do shopping
    ];

    // postes ao longo das calçadas e da praça
    for (let x = Math.floor(cx - R); x < cx + R; x += 4) {
      this.props.push({ type: "lamp", x: x + 0.15, y: S - 0.85 });
      this.props.push({ type: "lamp", x: x + 2.15, y: S + 2.15 });
      this.props.push({ type: "lamp", x: x + 1.15, y: S - 8.4 });
    }
    for (let y = S - 3; y > S - R; y -= 4) {
      this.props.push({ type: "lamp", x: VR - 0.85, y });
      this.props.push({ type: "lamp", x: VR + 2.15, y: y - 2 });
    }
    this.props.push({ type: "lamp", x: this.lotX0 - 3.5, y: S - 4.5 });
    this.props.push({ type: "billboard", x: this.lotX0 - 5, y: S - 3.4, text: "TASKS", sub: "24H" });

    // gente nas praças e calçadões, muitos com sacolas de compras
    for (let i = 0; i < 12; i++) {
      const p = this.plazas[i % 3];
      this.props.push(Object.assign(this._newPerson(false), {
        type: "person",
        x: p.x0 + 0.5 + r() * (p.x1 - p.x0 - 1),
        y: p.y0 + 0.3 + r() * (p.y1 - p.y0 - 0.6),
      }));
    }

    // separa o que fica atrás de tudo que se mexe e o que fica na frente da avenida
    this.props = this.props.filter((p) => p.type === "berm" || p.w || this._onScreen(p.x, p.y, 60));
    const isFront = (p) => p.y >= S + 2.6;
    const isDynamic = (p) => p.type === "lamp" && !isFront(p) && p.y > S - 1.5 && p.y < S + 2.6;
    this.dynProps = this.props.filter(isDynamic);
    this.backProps = this.props.filter((p) => !isFront(p) && !isDynamic(p));
    this.frontProps = this.props.filter(isFront);
    this.backCars = this.decoCars.filter((c) => c.y < S);
    this.frontCars = this.decoCars.filter((c) => c.y >= S);
  }

  _tile(x, y) {
    const S = this.S;
    const VR = this.VR;
    if (y >= S && y < S + 2) return "street";
    if (x >= VR && x < VR + 2 && y < S) return "street";
    if (y === S - 1 || y === S + 2) return "walk";
    if ((x === VR - 1 || x === VR + 2) && y < S) return "walk";
    if (y >= S - 7 && y <= S - 2 && x >= Math.floor(this.lotX0) && x < Math.ceil(this.lotX1)) return "lot";
    for (const p of this.plazas) if (x >= p.x0 && x < p.x1 && y >= p.y0 && y < p.y1) return "plaza";
    for (const l of this.lots) if (x >= l.x0 && x < l.x1 && y >= l.y0 && y < l.y1) return "lot";
    return "grass";
  }

  _newCar() {
    const r = Math.random;
    const k = r();
    return {
      color: CAR_COLORS[Math.floor(r() * CAR_COLORS.length)],
      kind: k < 0.14 ? "van" : k < 0.3 ? "bubble" : k < 0.42 ? "sport" : "car",
    };
  }

  _newPerson(walking) {
    const r = Math.random;
    const S = this.S;
    const dir = r() < 0.5 ? 1 : -1;
    const cx = (this.lotX0 + this.lotX1) / 2;
    const span = this.range * 0.55;
    return {
      x: walking ? cx + (r() * 2 - 1) * span : 0,
      y: r() < 0.5 ? S - 0.45 + (r() - 0.5) * 0.4 : S + 2.5 + (r() - 0.5) * 0.4,
      dir,
      speed: 0.45 + r() * 0.4,
      shirt: SHIRTS[Math.floor(r() * SHIRTS.length)],
      pants: PANTS[Math.floor(r() * PANTS.length)],
      skin: SKINS[Math.floor(r() * SKINS.length)],
      hair: ["#2A1A10", "#5A3A1A", "#C89A3A", "#1A1A1A", "#9A9A9A"][Math.floor(r() * 5)],
      step: r() * 4,
      pause: 0,
      bag: r() < 0.45 ? ["#E0443C", "#F2CC2E", "#2FAE52", "#E255A0", "#FFFFFF"][Math.floor(r() * 5)] : null,
    };
  }

  _streetCar(dir) {
    const r = Math.random;
    const c = this._newCar();
    const cx = (this.lotX0 + this.lotX1) / 2;
    const far = this.range * 0.6;
    return Object.assign(c, {
      x: dir > 0 ? cx - far - r() * 6 : cx + far + r() * 6,
      y: dir > 0 ? this.S + 1.5 : this.S + 0.5,
      hx: dir,
      hy: 0,
      speed: 2.2 + r() * 1.2,
      path: null,
      wait: 0,
    });
  }

  // ------------------------------------------------------------------ camadas fixas
  _buildStatic() {
    const make = () => {
      const c = document.createElement("canvas");
      c.width = this.lw;
      c.height = this.lh;
      return c;
    };
    const back = make();
    const g = back.getContext("2d");
    g.fillStyle = PAL.grass[1];
    g.fillRect(0, 0, this.lw, this.lh);
    const cx = Math.round((this.lotX0 + this.lotX1) / 2);
    const cy = this.S - 4;
    const R = this.range;
    for (let y = cy - R; y <= cy + R; y++) {
      for (let x = cx - R; x <= cx + R; x++) {
        const [sx, sy] = this.P(x, y);
        if (sx < -TW || sx > this.lw + TW || sy < -TH || sy > this.lh + TH) continue;
        this._groundTile(g, x, y);
      }
    }
    this._markings(g);
    const sorted = (list) => [...list].sort((a, b) => a.d - b.d);
    const backItems = [
      ...this.backProps.map((p) => ({ d: this._depth(p), f: () => this._prop(g, p) })),
      ...this.backCars.map((c) => ({ d: c.x + c.y, f: () => this._car(g, c.x, c.y, c.hx, c.hy, c, true) })),
    ];
    for (const it of sorted(backItems)) it.f();
    this.backLayer = back;

    const front = make();
    const f = front.getContext("2d");
    const frontItems = [
      ...this.frontProps.map((p) => ({ d: this._depth(p), f: () => this._prop(f, p) })),
      ...this.frontCars.map((c) => ({ d: c.x + c.y, f: () => this._car(f, c.x, c.y, c.hx, c.hy, c, true) })),
    ];
    for (const it of sorted(frontItems)) it.f();
    this.frontLayer = front;
  }

  _depth(p) {
    if (p.type === "berm") return p.y + p.d - 100; // o canteiro é chão: vai antes do que está em cima
    if (p.type === "billboard") return p.x + p.y + 3.8;
    if (p.w) return p.x + p.w / 2 + p.y + p.d / 2;
    return p.x + p.y;
  }

  _groundTile(g, x, y) {
    const kind = this._tile(x, y);
    const pts = [this.P(x, y), this.P(x + 1, y), this.P(x + 1, y + 1), this.P(x, y + 1)];
    const hash = Math.abs((x * 73856093) ^ (y * 19349663)) >>> 0;
    const look = {
      grass: [PAL.grass[hash % 2], PAL.grass[2]],
      street: PAL.street,
      walk: PAL.walk,
      plaza: PAL.plaza,
      lot: PAL.asphalt,
    }[kind];
    fillPoly(g, pts, look[0]);
    const [ax, ay] = pts[0];
    g.fillStyle = look[1];
    for (let i = 0; i < 7; i++) {
      const hx = (hash >> (i * 3)) % 11;
      const hy = (hash >> (i * 2 + 1)) % 6;
      g.fillRect(Math.round(ax - 5 + hx), Math.round(ay + 1 + hy), 1, 1);
    }
    if (kind === "walk" || kind === "plaza") {
      // juntas das placas de pedra
      line(g, ...pts[3], ...pts[2], look[1]);
      line(g, ...pts[1], ...pts[2], look[1]);
      if (kind === "plaza") {
        const m1 = this.P(x + 0.5, y);
        const m2 = this.P(x + 0.5, y + 1);
        line(g, ...m1, ...m2, look[1]);
      }
    }
  }

  _markings(g) {
    const S = this.S;
    const half = this.slots.length / 2;
    const cx = (this.lotX0 + this.lotX1) / 2;
    // faixa tracejada no meio da avenida e da rua lateral
    for (let x = Math.floor(cx - this.range); x < cx + this.range; x++) {
      line(g, ...this.P(x + 0.15, S + 1), ...this.P(x + 0.6, S + 1), PAL.white);
    }
    for (let y = S - 1; y > S - this.range; y--) {
      line(g, ...this.P(this.VR + 1, y + 0.15), ...this.P(this.VR + 1, y + 0.6), PAL.white);
    }
    // vagas decorativas
    for (const l of this.lines) {
      if (!this._onScreen(l.x, l.y0, 30)) continue;
      line(g, ...this.P(l.x, l.y0), ...this.P(l.x, l.y1 - 0.15), PAL.slot);
    }
    // vagas do pátio principal
    for (let i = 0; i <= half; i++) {
      const x = this.slotX0 + i;
      for (const [y0, y1] of [[S - 7, S - 5.2], [S - 2.8, S - 1]]) line(g, ...this.P(x, y0), ...this.P(x, y1), PAL.slot);
    }
    for (const y of [S - 7, S - 1]) line(g, ...this.P(this.slotX0, y), ...this.P(this.slotX0 + half, y), PAL.slot);
    // faixas de entrada e saída e setas
    for (const ex of [this.E0, this.E1]) {
      for (let y = S - 5; y < S - 1; y += 0.7) {
        for (const xx of [ex - 0.1, ex + 1.1]) line(g, ...this.P(xx, y), ...this.P(xx, y + 0.35), PAL.slot);
      }
    }
    this._arrow(g, this.E0 + 0.5, S - 2.6, -1);
    this._arrow(g, this.E1 + 0.5, S - 3.4, 1);
    for (let x = this.slotX0; x < this.slotX0 + half; x += 0.8) {
      line(g, ...this.P(x, S - 4), ...this.P(x + 0.35, S - 4), "#8A8EAD");
    }
  }

  _arrow(g, x, y, dir) {
    fillPoly(g, [this.P(x, y + dir * 0.7), this.P(x - 0.3, y + dir * 0.25), this.P(x + 0.3, y + dir * 0.25)], PAL.white);
    fillPoly(g, [this.P(x - 0.1, y + dir * 0.25), this.P(x + 0.1, y + dir * 0.25), this.P(x + 0.1, y - dir * 0.5), this.P(x - 0.1, y - dir * 0.5)], PAL.white);
  }

  // ------------------------------------------------------------------ lógica
  _update(dt) {
    const r = Math.random;
    this.gateIn = Math.max(0, this.gateIn - dt);
    this.gateOut = Math.max(0, this.gateOut - dt);
    if (this.shown < this.money) this.shown = Math.min(this.money, this.shown + Math.max(1, Math.ceil((this.money - this.shown) * dt * 3)));

    for (const car of this.cars) {
      if (car.likeT > 0) car.likeT -= dt;
      if (car.wait > 0) {
        car.wait -= dt;
        continue;
      }
      if (car.path && car.path.length) {
        const wp = car.path[0];
        const dx = wp.x - car.x;
        const dy = wp.y - car.y;
        const d = Math.abs(dx) + Math.abs(dy);
        const step = car.speed * dt * (wp.slow ? 0.5 : 1);
        if (!wp.reverse) {
          if (Math.abs(dx) > 0.001) [car.hx, car.hy] = [Math.sign(dx), 0];
          else if (Math.abs(dy) > 0.001) [car.hx, car.hy] = [0, Math.sign(dy)];
        }
        if (d <= step) {
          car.x = wp.x;
          car.y = wp.y;
          car.path.shift();
          if (wp.wait) car.wait = wp.wait;
          if (wp.gate === "in") this.gateIn = 1.4;
          if (wp.gate === "out") {
            this.gateOut = 1.4;
            const fee = 5 + Math.floor(r() * 4) * 5;
            this.money += fee;
            const [sx, sy] = this.P(car.x, car.y, 0.6);
            this.pops.push({ sx, sy, t: 0, text: `+$${fee}`, like: true, car });
            car.likeT = LIKE_DUR; // o motorista põe o braço para fora e faz joinha
          }
          if (wp.park) {
            wp.park.car = { color: car.color, kind: car.kind };
            wp.park.reserved = false;
            car.gone = true;
          }
        } else if (Math.abs(dx) > 0.001) car.x += Math.sign(dx) * step;
        else car.y += Math.sign(dy) * step;
        continue;
      }
      const ahead = this.cars.find(
        (o) => o !== car && !o.path && o.y === car.y && (o.x - car.x) * car.hx > 0 && (o.x - car.x) * car.hx < 1.4
      );
      if (!ahead) car.x += car.hx * car.speed * dt;
      const cx = (this.lotX0 + this.lotX1) / 2;
      if (Math.abs(car.x - cx) > this.range * 0.7) car.gone = true;
    }
    this.cars = this.cars.filter((c) => !c.gone);
    if (this.cars.filter((c) => !c.path).length < 3) this.cars.push(this._streetCar(r() < 0.5 ? 1 : -1));

    this.timer -= dt;
    if (this.timer <= 0 && this.cars.filter((c) => c.path).length < 2) {
      this.timer = 2 + r() * 3;
      const full = this.slots.filter((s) => s.car && !s.reserved);
      const empty = this.slots.filter((s) => !s.car && !s.reserved);
      if (full.length && (r() < 0.5 || !empty.length)) this._leave(full[Math.floor(r() * full.length)]);
      else if (empty.length) this._arrive(empty[Math.floor(r() * empty.length)]);
    }

    // pessoas andando nas calçadas (às vezes param um pouco)
    const cx = (this.lotX0 + this.lotX1) / 2;
    const span = this.range * 0.6;
    for (const p of this.people) {
      if (p.pause > 0) {
        p.pause -= dt;
        continue;
      }
      p.x += p.dir * p.speed * dt;
      p.step += p.speed * dt * 6;
      if (r() < 0.003) p.pause = 1 + r() * 2.5;
      if (Math.abs(p.x - cx) > span) {
        Object.assign(p, this._newPerson(true));
        p.x = cx - p.dir * span;
      }
    }

    for (const p of this.pops) p.t += dt;
    this.pops = this.pops.filter((p) => p.t < LIKE_DUR);
  }

  _arrive(slot) {
    const S = this.S;
    const car = this._streetCar(1);
    car.speed = 2.6;
    const lane = this.E0 + 0.5;
    car.path = [
      { x: lane, y: S + 1.5 },
      { x: lane, y: S - 0.6, slow: true, wait: 0.8, gate: "in" },
      { x: lane, y: S - 4 },
      { x: slot.x, y: S - 4 },
      { x: slot.x, y: slot.y, slow: true, park: slot },
    ];
    slot.reserved = true;
    this.cars.push(car);
  }

  _leave(slot) {
    const S = this.S;
    const lane = this.E1 + 0.5;
    const car = Object.assign(this._newCar(), slot.car, {
      x: slot.x,
      y: slot.y,
      hx: 0,
      hy: slot.row === "A" ? -1 : 1,
      speed: 2.4,
      wait: 0,
    });
    slot.car = null;
    car.path = [
      { x: slot.x, y: S - 4, reverse: true, slow: true }, // ré até o corredor
      { x: lane, y: S - 4 },
      { x: lane, y: S - 2, slow: true, wait: 0.8, gate: "out" },
      { x: lane, y: S + 1.5, slow: true },
      { x: lane + this.range, y: S + 1.5 },
    ];
    this.cars.push(car);
  }

  // ------------------------------------------------------------------ desenho
  _draw(t) {
    const g = this.ctx;
    g.drawImage(this.backLayer, 0, 0);
    const S = this.S;

    const items = [];
    for (const s of this.slots) if (s.car) items.push({ d: s.x + s.y, f: () => this._car(g, s.x, s.y, 0, s.row === "A" ? -1 : 1, s.car, true) });
    for (const c of this.cars) items.push({ d: c.x + c.y, f: () => this._car(g, c.x, c.y, c.hx, c.hy, c, false) });
    for (const p of this.people) items.push({ d: p.x + p.y, f: () => this._person(g, p) });
    for (const p of this.dynProps) items.push({ d: this._depth(p), f: () => this._prop(g, p) });
    items.push({ d: this.E0 + 1.4 + S - 1.3, f: () => this._booth(g, this.E0 + 1.15, S - 1.6, this.gateIn > 0, t) });
    items.push({ d: this.E1 - 0.6 + S - 2.3, f: () => this._booth(g, this.E1 - 0.75, S - 2.6, this.gateOut > 0, t) });
    items.sort((a, b) => a.d - b.d);
    for (const it of items) it.f();

    g.drawImage(this.frontLayer, 0, 0);
    this._panel(g);

    for (const p of this.pops) this._likePop(g, p);
  }

  // depois de pagar: o motorista põe o braço para fora e aparece um joinha GIGANTE em cima
  // do carro (cresce com um "pulo", balança, solta raios e corações) e o valor pago sobe
  _likePop(g, p) {
    const t = p.t;
    const car = p.car;
    if (car && !car.gone) [p.sx, p.sy] = this.P(car.x, car.y, 0.6); // acompanha o carro
    const ending = t > LIKE_DUR - 0.5;
    const blink = ending && Math.floor(t * 12) % 2;
    if (!blink) this._text(g, p.text, Math.round(p.sx - 22), Math.round(p.sy - 6 - Math.min(1, t) * 12), "#7CFF6B", "#123A10");
    const e = t - 0.55; // o joinha gigante aparece depois que o braço já está para fora
    if (e < 0 || blink) return;
    // escala em degraus (pixels nítidos): cresce, passa do ponto e assenta
    const steps = [1, 2, 3, 3, 2];
    const scale = steps[Math.min(steps.length - 1, Math.floor(e / 0.06))];
    const bob = e > 0.45 ? Math.round(Math.sin(e * 7) * 2) : 0;
    const gw = THUMB[0].length * scale;
    const gh = THUMB.length * scale;
    const cx = Math.round(p.sx + 6);
    const bottom = Math.round(p.sy - 12 + bob);
    const left = cx - Math.round(gw / 2);
    const top = bottom - gh;
    // raios piscando em volta
    if (scale >= 2) {
      const rays = 10;
      for (let i = 0; i < rays; i++) {
        if ((i + Math.floor(e * 8)) % 2) continue;
        const ang = (i / rays) * Math.PI * 2 + 0.3;
        const r0 = gw * 0.7;
        for (let k = 0; k < 6; k += 2) {
          const rx = Math.round(cx + Math.cos(ang) * (r0 + k));
          const ry = Math.round(top + gh / 2 + Math.sin(ang) * (r0 + k) * 0.9);
          g.fillStyle = PAL.outline;
          g.fillRect(rx - 1, ry - 1, 4, 4);
          g.fillStyle = k < 2 ? "#FFF6B0" : "#FFD34D";
          g.fillRect(rx, ry, 2, 2);
        }
      }
    }
    const cells = [];
    THUMB.forEach((row, yy) => [...row].forEach((ch, xx) => ch !== "." && cells.push([xx, yy, ch])));
    // sombra, depois halo branco, depois o desenho
    g.fillStyle = "rgba(0,0,0,0.35)";
    for (const [xx, yy] of cells) g.fillRect(left + xx * scale + 2, top + yy * scale + 2, scale, scale);
    g.fillStyle = "#FFFFFF";
    for (const [xx, yy] of cells) g.fillRect(left + xx * scale - 1, top + yy * scale - 1, scale + 2, scale + 2);
    const cols = { 1: PAL.outline, 2: "#FFD34D", 3: "#3C78E0" };
    for (const [xx, yy, ch] of cells) {
      g.fillStyle = cols[ch];
      g.fillRect(left + xx * scale, top + yy * scale, scale, scale);
    }
    // brilho na ponta do polegar
    if (scale >= 2) {
      g.fillStyle = "#FFF6D0";
      g.fillRect(left + 6 * scale, top + 1 * scale, scale, scale);
      g.fillRect(left + 5 * scale + Math.floor(scale / 2), top + 5 * scale, scale, Math.max(1, Math.floor(scale / 2)));
    }
    // corações subindo dos lados
    for (let i = 0; i < 4; i++) {
      const ht = e - 0.25 - i * 0.22;
      if (ht <= 0 || ht > 1.6) continue;
      const side = i % 2 ? 1 : -1;
      const hx = Math.round(cx + side * (gw / 2 + 4 + i * 2) + Math.sin(ht * 6 + i) * 2);
      const hy = Math.round(top + gh * 0.6 - ht * 14);
      const hs = 1;
      g.fillStyle = i % 2 ? "#FF7AB6" : "#FF3B5C";
      HEART.forEach((row, yy) => [...row].forEach((ch, xx) => ch === "1" && g.fillRect(hx + xx * hs, hy + yy * hs, hs, hs)));
    }
  }

  // carro cartunesco: carroceria arredondada, cabine de vidro, rodas e contorno escuro
  _car(g, x, y, hx, hy, car, parked) {
    const kind = car.kind || "car";
    const along = hx !== 0;
    const dims = { car: [0.84, 0.46], sport: [0.86, 0.44], bubble: [0.6, 0.46], van: [0.9, 0.5] }[kind];
    const [L, W] = dims;
    const sx = along ? L : W;
    const sy = along ? W : L;
    const x0 = x - sx / 2;
    const y0 = y - sy / 2;
    const body = kind === "van" ? "#EFE6C8" : car.color;
    const bodyH = kind === "van" ? 0.3 : kind === "sport" ? 0.17 : 0.21;
    const cab = {
      car: [0.42, 0.16, 0.19, 0.08],
      sport: [0.34, 0.24, 0.14, 0.1],
      bubble: [0.42, 0.1, 0.24, 0.1],
      van: [0.84, 0.03, 0.16, 0.03],
    }[kind]; // [comprimento, recuo de trás, altura, inclinação]
    // posição da cabine ao longo do carro (recuada para trás)
    let cx0 = x0 + 0.04;
    let cy0 = y0 + 0.04;
    let csx = sx - 0.08;
    let csy = sy - 0.08;
    const fwd = along ? hx : hy;
    if (along) {
      csx = cab[0];
      cx0 = fwd > 0 ? x0 + cab[1] : x0 + sx - cab[1] - cab[0];
    } else {
      csy = cab[0];
      cy0 = fwd > 0 ? y0 + cab[1] : y0 + sy - cab[1] - cab[0];
    }
    const z0 = 0.07;
    const zc = z0 + bodyH;

    shadow(this, g, x0 + 0.1, y0 + 0.1, sx, sy);
    // contorno: as mesmas formas um pouco maiores, em tom escuro
    const e = 0.07;
    frustum(this, g, x0 - e, y0 - e, z0 - 0.04, sx + 2 * e, sy + 2 * e, bodyH + 0.06, 0.03, PAL.outline, PAL.outline, PAL.outline);
    frustum(this, g, cx0 - e, cy0 - e, zc - 0.02, csx + 2 * e, csy + 2 * e, cab[2] + 0.05, cab[3], PAL.outline, PAL.outline, PAL.outline);
    // rodas
    const wheel = (px, py) => {
      g.fillStyle = "#101018";
      g.fillRect(Math.round(px) - 1, Math.round(py) - 1, 2, 2);
    };
    if (along) {
      wheel(...this.P(x0 + 0.2, y0 + sy, 0.06));
      wheel(...this.P(x0 + sx - 0.2, y0 + sy, 0.06));
    } else {
      wheel(...this.P(x0 + sx, y0 + 0.2, 0.06));
      wheel(...this.P(x0 + sx, y0 + sy - 0.2, 0.06));
    }
    // carroceria
    frustum(this, g, x0, y0, z0, sx, sy, bodyH, 0.04, shade(body, 28), body, shade(body, -42));
    // faixa decorativa na van
    if (kind === "van") {
      const c2 = car.color;
      if (along) line(g, ...this.P(x0 + 0.05, y0 + sy, z0 + bodyH * 0.45), ...this.P(x0 + sx - 0.05, y0 + sy, z0 + bodyH * 0.45), c2);
      else line(g, ...this.P(x0 + sx, y0 + 0.05, z0 + bodyH * 0.45), ...this.P(x0 + sx, y0 + sy - 0.05, z0 + bodyH * 0.45), shade(c2, -30));
    }
    // cabine de vidro com teto da cor do carro
    frustum(this, g, cx0, cy0, zc, csx, csy, cab[2], cab[3], shade(body, kind === "van" ? 10 : 40), "#A9DDF5", "#6FA6CF");
    // motorista visto pelo vidro (só nos carros andando)
    if (!parked) {
      const [dx, dy] = this.P(cx0 + csx * 0.55, cy0 + csy * 0.55, zc + cab[2] * 0.55);
      g.fillStyle = car.skin || (car.skin = SKINS[Math.floor(Math.random() * SKINS.length)]);
      g.fillRect(Math.round(dx) - 1, Math.round(dy) - 1, 2, 2);
      g.fillStyle = "#2A1A10";
      g.fillRect(Math.round(dx) - 1, Math.round(dy) - 2, 2, 1);
    }
    // brilho no teto
    const [hx2, hy2] = this.P(cx0 + csx * 0.35, cy0 + csy * 0.35, zc + cab[2]);
    g.fillStyle = "rgba(255,255,255,0.75)";
    g.fillRect(Math.round(hx2), Math.round(hy2), 2, 1);
    // braço saindo pela janela: estica para o lado, levanta e faz joinha
    if (car.likeT > 0) {
      const e = LIKE_DUR - car.likeT;
      const side = along ? this.P(cx0 + csx / 2, y0 + sy, zc + 0.08) : this.P(x0 + sx, cy0 + csy / 2, zc + 0.08);
      const dir = along ? -1 : 1; // para que lado da tela o braço sai
      const ax = Math.round(side[0]);
      const ay = Math.round(side[1]);
      const out = Math.min(5, Math.round((e / 0.3) * 5)); // antebraço para fora
      const up = e < 0.3 ? 0 : Math.min(5, Math.round(((e - 0.3) / 0.2) * 5)); // braço levantando
      const ex = ax + dir * out;
      const shake = e > 0.5 ? Math.floor(e * 10) % 2 : 0;
      const skin = car.skin || "#F1C27D";
      const rect = (x, y, w, h, c) => {
        g.fillStyle = c;
        g.fillRect(Math.min(x, x + w), y, Math.abs(w), h);
      };
      // contorno e pele do antebraço (horizontal) e do braço (vertical)
      rect(ax - dir, ay - 2, dir * (out + 2), 4, PAL.outline);
      if (up) rect(ex - 1 - (dir < 0 ? 1 : 0), ay - up - 1, 4, up + 2, PAL.outline);
      rect(ax, ay - 1, dir * out, 2, skin);
      if (up) rect(ex - (dir < 0 ? 1 : 0), ay - up, 2, up, skin);
      // mão fechada com o polegar para cima
      if (e > 0.5) {
        const hx = ex - 1 - (dir < 0 ? 1 : 0);
        const hy = ay - up - 4 - shake;
        rect(hx - 1, hy - 1, 6, 5, PAL.outline);
        rect(hx, hy, 4, 3, skin);
        rect(hx + 1, hy - 4, 3, 4, PAL.outline);
        rect(hx + 2, hy - 3, 1, 3, skin);
      }
    }
    // faróis (frente para a câmera) ou lanternas (traseira para a câmera)
    const dot = (a, b) => g.fillRect(Math.round(a), Math.round(b), 1, 1);
    const lz = z0 + bodyH * 0.6;
    if (hx !== 0) {
      g.fillStyle = hx > 0 ? (parked ? "#E8E2B0" : "#FFF6C0") : "#FF3B30";
      dot(...this.P(x0 + sx, y0 + 0.1, lz));
      dot(...this.P(x0 + sx, y0 + sy - 0.12, lz));
    } else {
      g.fillStyle = hy > 0 ? (parked ? "#E8E2B0" : "#FFF6C0") : "#FF3B30";
      dot(...this.P(x0 + 0.1, y0 + sy, lz));
      dot(...this.P(x0 + sx - 0.12, y0 + sy, lz));
    }
  }

  _person(g, p) {
    const [sx, sy] = this.P(p.x, p.y, 0);
    const x = Math.round(sx);
    const y = Math.round(sy);
    g.fillStyle = "rgba(0,0,0,0.35)";
    g.fillRect(x - 1, y, 4, 1);
    const frame = p.pause > 0 || p.type === "person" ? 0 : Math.floor(p.step) % 2;
    g.fillStyle = p.pants;
    if (frame) {
      g.fillRect(x, y - 2, 1, 2);
      g.fillRect(x + 1, y - 3, 1, 2);
    } else {
      g.fillRect(x, y - 3, 2, 3);
    }
    g.fillStyle = p.shirt;
    g.fillRect(x, y - 6, 2, 3);
    g.fillStyle = shade(p.shirt, -40);
    g.fillRect(x + 1, y - 6, 1, 3);
    g.fillStyle = p.skin;
    g.fillRect(x, y - 8, 2, 2);
    g.fillStyle = p.hair;
    g.fillRect(x, y - 9, 2, 1);
    if (p.bag) {
      // sacola de compras na mão
      const bx = p.dir > 0 ? x + 2 : x - 2;
      g.fillStyle = PAL.outline;
      g.fillRect(bx, y - 5, 2, 1);
      g.fillStyle = p.bag;
      g.fillRect(bx, y - 4, 2, 3);
    }
  }

  _booth(g, x, y, open, t) {
    shadow(this, g, x + 0.1, y + 0.1, 0.6, 0.6);
    box(this, g, x - 0.03, y - 0.03, 0, 0.66, 0.66, 0.64, PAL.outline, PAL.outline, PAL.outline);
    box(this, g, x, y, 0, 0.6, 0.6, 0.62, "#ECECEC", "#D4D4DA", "#A9A9B4");
    const [wx, wy] = this.P(x + 0.12, y + 0.6, 0.5);
    g.fillStyle = "#6FB2E6";
    g.fillRect(Math.round(wx), Math.round(wy), 5, 3);
    box(this, g, x - 0.06, y - 0.06, 0.62, 0.72, 0.72, 0.09, "#E0443C", "#B8322D", "#8E2622");
    const px = x - 0.05;
    const py = y + 0.62;
    const [bx, by] = this.P(px, py, 0.35);
    if (open) {
      for (let i = 0; i < 10; i++) {
        g.fillStyle = Math.floor(i / 2) % 2 ? "#F4F4F4" : "#E0342C";
        g.fillRect(Math.round(bx), Math.round(by) - i, 1, 1);
      }
    } else {
      const [ex, ey] = this.P(px - 1.0, py, 0.35);
      const n = Math.ceil(Math.abs(ex - bx));
      for (let i = 0; i <= n; i++) {
        const k = i / n;
        g.fillStyle = Math.floor(i / 2) % 2 ? "#F4F4F4" : "#E0342C";
        g.fillRect(Math.round(bx + (ex - bx) * k), Math.round(by + (ey - by) * k), 1, 1);
      }
    }
    g.fillStyle = open ? "#3DDC84" : Math.sin(t * 5) > 0 ? "#FF3B30" : "#6A1A16";
    const [lx, ly] = this.P(x + 0.6, y + 0.6, 0.64);
    g.fillRect(Math.round(lx) - 1, Math.round(ly) - 1, 2, 1);
  }

  _prop(g, p) {
    if (p.type === "pine") return this._pine(g, p.x, p.y, p.z || 0, p.s || 1);
    if (p.type === "lamp") return this._lamp(g, p.x, p.y);
    if (p.type === "person") return this._person(g, p);
    if (p.type === "billboard") return this._billboard(g, p);
    if (p.type === "shop") return this._shop(g, p);
    if (p.type === "office") return this._office(g, p);
    if (p.type === "house") return this._house(g, p);
    if (p.type === "tree") return this._tree(g, p.x, p.y, p.s || 1);
    if (p.type === "berm") {
      // canteiro elevado: terra avermelhada nas laterais e grama em cima
      box(this, g, p.x, p.y, 0, p.w, p.d, 0.3, "#4FA03A", "#9A4A30", "#6E3020");
      line(g, ...this.P(p.x, p.y + p.d, 0.3), ...this.P(p.x + p.w, p.y + p.d, 0.3), "#6BBF4E");
      for (let x = p.x; x < p.x + p.w; x += 0.5) {
        const [a, b] = this.P(x, p.y + p.d, 0.12);
        g.fillStyle = "#7E3A26";
        g.fillRect(Math.round(a), Math.round(b), 1, 1);
      }
    }
  }

  // ------------------------------------------------------------------ construções
  _faceY(g, x0, x1, y, z0, z1, color) {
    fillPoly(g, [this.P(x0, y, z0), this.P(x1, y, z0), this.P(x1, y, z1), this.P(x0, y, z1)], color);
  }

  _faceX(g, x, y0, y1, z0, z1, color) {
    fillPoly(g, [this.P(x, y0, z0), this.P(x, y1, z0), this.P(x, y1, z1), this.P(x, y0, z1)], color);
  }

  /** Escreve na face +y (virada para a câmera), acompanhando a inclinação. */
  _faceText(g, text, x, y, z, color) {
    const du = 0.125;
    let u = x;
    for (const ch of text) {
      const glyph = LETTERS[ch];
      if (glyph) {
        glyph.forEach((rowBits, v) =>
          [...rowBits].forEach((b, i) => {
            if (b !== "1") return;
            const [sx, sy] = this.P(u + i * du, y, z);
            g.fillStyle = color;
            g.fillRect(Math.round(sx), Math.round(sy + v), 1, 1);
          })
        );
      }
      u += 4 * du;
    }
  }

  _shop(g, p) {
    const { x, y, w, d, h, c, awn } = p;
    const front = y + d;
    shadow(this, g, x + 0.3, y + 0.3, w, d);
    box(this, g, x - 0.06, y - 0.06, 0, w + 0.12, d + 0.12, h + 0.06, PAL.outline, PAL.outline, PAL.outline);
    box(this, g, x, y, 0, w, d, h, "#A4A4B0", c, shade(c, -38));
    // mureta do telhado
    line(g, ...this.P(x, front, h), ...this.P(x + w, front, h), shade(c, 25));
    box(this, g, x + 0.15, y + 0.15, h, w - 0.3, d - 0.3, 0.04, "#8E8E9C", "#8E8E9C", "#7A7A88");
    // vitrine e porta no térreo
    this._faceY(g, x + 0.15, x + w - 0.15, front, 0.08, 0.56, "#4E77A6");
    for (let u = x + 0.3; u < x + w - 0.3; u += 0.55) {
      const [a, b] = this.P(u, front, 0.5);
      g.fillStyle = "#BFE3F7";
      g.fillRect(Math.round(a), Math.round(b), 1, 1);
      g.fillRect(Math.round(a) + 1, Math.round(b) + 1, 1, 1);
    }
    const doorX = p.mall ? x + w / 2 - 0.4 : x + w * 0.62;
    this._faceY(g, doorX, doorX + (p.mall ? 0.8 : 0.32), front, 0.02, 0.5, "#2E3D5A");
    // janelas do andar de cima
    for (let u = x + 0.25; u < x + w - 0.3; u += 0.5) this._faceY(g, u, u + 0.26, front, h - 0.38, h - 0.16, "#6F98C2");
    for (let v = y + 0.3; v < front - 0.3; v += 0.6) this._faceX(g, x + w, v, v + 0.3, h - 0.38, h - 0.16, "#557BA0");
    // toldo listrado
    const az = 0.7;
    for (let u = x + 0.08, i = 0; u < x + w - 0.08; u += 0.25, i++) {
      const u1 = Math.min(u + 0.25, x + w - 0.08);
      fillPoly(g, [this.P(u, front, az), this.P(u1, front, az), this.P(u1, front + 0.32, az - 0.16), this.P(u, front + 0.32, az - 0.16)], i % 2 ? "#F6F2EA" : awn);
    }
    line(g, ...this.P(x + 0.08, front + 0.32, az - 0.17), ...this.P(x + w - 0.08, front + 0.32, az - 0.17), shade(awn, -50));
    // letreiro no telhado
    const tw = p.sign.length * 4 - 1;
    const sw = (tw + 4) / 8; // largura em casas
    const sx0 = x + (w - sw) / 2;
    box(this, g, sx0 - 0.05, front - 0.27, h, sw + 0.1, 0.14, 0.44, PAL.outline, PAL.outline, PAL.outline);
    box(this, g, sx0, front - 0.22, h + 0.02, sw, 0.06, 0.38, "#FFFFFF", p.mall ? "#E0443C" : "#FFF8E6", "#C9C2B0");
    this._faceText(g, p.sign, sx0 + 2 / 8, front - 0.16, h + 0.36, p.mall ? "#FFFFFF" : shade(awn, -30));
  }

  _office(g, p) {
    const { x, y, w, d, h, c } = p;
    const front = y + d;
    let seed = p.seed + 1;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    shadow(this, g, x + 0.4, y + 0.4, w, d);
    box(this, g, x - 0.06, y - 0.06, 0, w + 0.12, d + 0.12, h + 0.06, PAL.outline, PAL.outline, PAL.outline);
    box(this, g, x, y, 0, w, d, h, "#8A90A0", c, shade(c, -42));
    // portaria no térreo
    this._faceY(g, x + w / 2 - 0.35, x + w / 2 + 0.35, front, 0.02, 0.42, "#3A4A66");
    // grade de janelas (algumas acesas)
    for (let z = 0.55; z < h - 0.2; z += 0.32) {
      for (let u = x + 0.15; u < x + w - 0.2; u += 0.3) this._faceY(g, u, u + 0.18, front, z, z + 0.17, rnd() < 0.18 ? "#D8EEFA" : "#5A7FA8");
      for (let v = y + 0.15; v < front - 0.2; v += 0.3) this._faceX(g, x + w, v, v + 0.18, z, z + 0.17, rnd() < 0.12 ? "#B8D4E8" : "#46658A");
    }
    // topo: beiral, casa de máquinas e antena ou letreiro
    line(g, ...this.P(x, front, h), ...this.P(x + w, front, h), shade(c, 30));
    box(this, g, x + w * 0.3, y + d * 0.3, h, w * 0.35, d * 0.35, 0.22, "#9A9AA8", "#7E7E8C", "#64646F");
    if (p.sign) {
      const tw = p.sign.length * 4 - 1;
      const sw = (tw + 4) / 8;
      const sx0 = x + (w - sw) / 2;
      box(this, g, sx0 - 0.05, front - 0.25, h, sw + 0.1, 0.12, 0.42, PAL.outline, PAL.outline, PAL.outline);
      box(this, g, sx0, front - 0.2, h + 0.02, sw, 0.05, 0.36, "#FFFFFF", "#2D5BD6", "#1F45A8");
      this._faceText(g, p.sign, sx0 + 2 / 8, front - 0.15, h + 0.34, "#FFFFFF");
    } else if (rnd() < 0.5) {
      const [a, b] = this.P(x + w * 0.7, y + d * 0.7, h);
      g.fillStyle = "#3A3A46";
      g.fillRect(Math.round(a), Math.round(b) - 9, 1, 9);
      g.fillStyle = "#FF3B30";
      g.fillRect(Math.round(a), Math.round(b) - 10, 1, 1);
    }
  }

  _house(g, p) {
    const { x, y, w, d, c } = p;
    shadow(this, g, x + 0.25, y + 0.25, w, d);
    // cerquinha branca na frente
    for (let u = x - 0.2; u <= x + w + 0.2; u += 0.25) {
      const [a, b] = this.P(u, y + d + 0.45, 0);
      g.fillStyle = "#F4F4F0";
      g.fillRect(Math.round(a), Math.round(b) - 3, 1, 3);
    }
    line(g, ...this.P(x - 0.2, y + d + 0.45, 0.17), ...this.P(x + w + 0.2, y + d + 0.45, 0.17), "#F4F4F0");
    const wallH = 0.85;
    box(this, g, x - 0.06, y - 0.06, 0, w + 0.12, d + 0.12, wallH + 0.04, PAL.outline, PAL.outline, PAL.outline);
    box(this, g, x, y, 0, w, d, wallH, c[0], c[0], c[1]);
    for (let u = x + 0.25; u < x + w - 0.3; u += 0.65) this._faceY(g, u, u + 0.28, y + d, 0.4, 0.68, "#6FA8D8");
    this._faceX(g, x + w, y + 0.5, y + 0.85, 0.4, 0.68, "#5F8FB8");
    this._faceY(g, x + w * 0.62, x + w * 0.62 + 0.3, y + d, 0, 0.5, "#7A4E2E");
    // telhado de duas águas com contorno
    const z0 = wallH;
    const z1 = wallH + 0.6;
    const o = 0.14;
    const A = this.P(x - o, y - o, z0);
    const B = this.P(x + w + o, y - o, z0);
    const C = this.P(x + w + o, y + d + o, z0);
    const D = this.P(x - o, y + d + o, z0);
    const R1 = this.P(x - o, y + d / 2, z1);
    const R2 = this.P(x + w + o, y + d / 2, z1);
    const grow = (pts, k) => pts.map(([a, b]) => [a, b - k]);
    fillPoly(g, grow([A, B, R2, R1], 1), PAL.outline);
    fillPoly(g, [R1, R2, [C[0] + 1, C[1] + 1], [D[0] - 1, D[1] + 1]], PAL.outline);
    fillPoly(g, [A, B, R2, R1], c[3]);
    fillPoly(g, [this.P(x + w, y, z0), this.P(x + w, y + d, z0), this.P(x + w, y + d / 2, z1 - 0.05)], c[1]);
    fillPoly(g, [R1, R2, C, D], c[2]);
    line(g, R1[0], R1[1], R2[0], R2[1], shade(c[2], 40));
    // chaminé
    box(this, g, x + w * 0.7, y + d * 0.25, z0 + 0.2, 0.22, 0.22, 0.45, "#B04A3A", "#9A3E30", "#7A3026");
  }

  _tree(g, x, y, s = 1) {
    shadow(this, g, x - 0.15, y + 0.05, 0.8 * s, 0.55 * s);
    const [cx, base] = this.P(x, y, 0);
    const X = Math.round(cx);
    const Y = Math.round(base);
    g.fillStyle = "#6A4426";
    g.fillRect(X, Y - 5, 2, 5);
    const blob = (bx, by, rad, col) => {
      g.fillStyle = col;
      for (let yy = -rad; yy <= rad; yy++) {
        const half = Math.round(Math.sqrt(rad * rad - yy * yy) * 1.15);
        g.fillRect(Math.round(bx - half), Math.round(by + yy), half * 2 + 1, 1);
      }
    };
    const r0 = Math.round(6 * s);
    const cy = Y - 5 - r0 + 2;
    blob(X + 1, cy, r0 + 1, PAL.outline);
    blob(X + 1, cy, r0, "#2E7A36");
    blob(X - 1, cy - 1, r0 - 2, "#3E9444");
    blob(X - 2, cy - 3, Math.max(1, r0 - 4), "#5DB256");
    g.fillStyle = "#86D46E";
    g.fillRect(X - 3, cy - 4, 1, 1);
  }

  _pine(g, x, y, z, s) {
    shadow(this, g, x - 0.05, y + 0.05, 0.55 * s, 0.4 * s);
    const [cx, base] = this.P(x, y, z);
    const X = Math.round(cx);
    const Y = Math.round(base);
    g.fillStyle = "#5A3A20";
    g.fillRect(X, Y - 3, 1, 3);
    // três andares de galhos, do maior para o menor
    const tiers = [[6, 7, 3], [5, 6, 8], [3, 5, 12]];
    for (const [half, hgt, lift] of tiers) {
      const hw = Math.round(half * s);
      const ht = Math.round(hgt * s);
      const by = Y - Math.round(lift * s);
      const tip = [X + 0.5, by - ht];
      fillPoly(g, [tip, [X - hw, by], [X + hw + 1, by]], PAL.outline);
      fillPoly(g, [[X + 0.5, by - ht + 1], [X - hw + 1, by - 1], [X + hw, by - 1]], "#24683A");
      fillPoly(g, [[X + 0.5, by - ht + 1], [X - hw + 1, by - 1], [X + 0.5, by - 1]], "#3A8A48");
    }
    g.fillStyle = "#5CB060";
    g.fillRect(X - 1, Y - Math.round(13 * s), 1, 1);
  }

  _lamp(g, x, y) {
    const [ax, ay] = this.P(x, y, 0);
    const [, ty] = this.P(x, y, 1.35);
    const X = Math.round(ax);
    g.fillStyle = "rgba(0,0,0,0.3)";
    g.fillRect(X, Math.round(ay), 3, 1);
    g.fillStyle = "#2A2A35";
    g.fillRect(X, Math.round(ty), 1, Math.round(ay - ty));
    g.fillRect(X - 1, Math.round(ty), 3, 1);
    g.fillStyle = "#FFF2B0";
    g.fillRect(X - 1, Math.round(ty) + 1, 3, 1);
  }

  _billboard(g, p) {
    const { x, y } = p;
    const z0 = p.z || 0;
    const w = 3.8;
    const du = 0.125; // 1 pixel ao longo da placa
    // dois postes
    for (const px of [x + 0.6, x + w - 0.6]) {
      const [a, b] = this.P(px, y, z0);
      const [, c] = this.P(px, y, z0 + 1.1);
      g.fillStyle = "#3A3A46";
      g.fillRect(Math.round(a), Math.round(c), 2, Math.round(b - c));
    }
    shadow(this, g, x + 0.2, y + 0.2, w, 0.25);
    // placa: moldura escura e face clara virada para a câmera (+y)
    box(this, g, x - 0.08, y - 0.05, z0 + 1.03, w + 0.16, 0.18, 1.34, PAL.outline, PAL.outline, PAL.outline);
    box(this, g, x, y, z0 + 1.1, w, 0.08, 1.2, "#D8D8D8", "#F4F1E8", "#B0ADA6");
    // faixa vermelha no topo
    fillPoly(g, [this.P(x, y + 0.08, z0 + 2.3), this.P(x + w, y + 0.08, z0 + 2.3), this.P(x + w, y + 0.08, z0 + 2.14), this.P(x, y + 0.08, z0 + 2.14)], "#E0443C");
    // "P" azul e textos, desenhados pixel a pixel acompanhando a inclinação da placa
    const face = (u, v, color) => {
      // u: casas ao longo da placa, v: altura em pixels a partir do topo da área útil
      const [sx, sy] = this.P(x + u, y + 0.08, z0 + 2.12);
      g.fillStyle = color;
      g.fillRect(Math.round(sx), Math.round(sy + v), 1, 1);
    };
    // quadrado azul com P
    for (let i = 0; i < 9; i++) for (let v = 1; v < 11; v++) face(0.2 + i * du, v, "#2D5BD6");
    const pGlyph = ["111", "101", "111", "100", "100"];
    pGlyph.forEach((row, v) => [...row].forEach((b, i) => b === "1" && face(0.2 + (i + 3) * du, v + 3, "#FFFFFF")));
    const write = (text, u0, v0, color) => {
      let u = u0;
      for (const ch of text) {
        const glyph = LETTERS[ch];
        if (glyph) glyph.forEach((row, v) => [...row].forEach((b, i) => b === "1" && face(u + i * du, v0 + v, color)));
        u += 4 * du;
      }
    };
    write(p.text, 1.45, 1, "#1C1B26");
    write(p.sub, 1.45, 7, "#E0443C");
  }

  _panel(g) {
    const text = `$${Math.floor(this.shown)}`;
    const w = text.length * 4 + 9;
    const hh = 13;
    const [ax, ay] = this.P(this.lotX0, this.S - 8, 0.5);
    const x = Math.min(this.lw - w - 2, Math.max(2, Math.round(ax) - w - 2));
    const y = Math.max(2, Math.round(ay) - hh - 4);
    g.fillStyle = "#C3C3C3";
    g.fillRect(x, y, w, hh);
    g.fillStyle = "#FFFFFF";
    g.fillRect(x, y, w, 1);
    g.fillRect(x, y, 1, hh);
    g.fillStyle = "#555555";
    g.fillRect(x, y + hh - 1, w, 1);
    g.fillRect(x + w - 1, y, 1, hh);
    g.fillStyle = "#0E2A12";
    g.fillRect(x + 2, y + 2, w - 4, hh - 4);
    g.fillStyle = "#555555";
    g.fillRect(x + 2, y + 2, w - 4, 1);
    g.fillRect(x + 2, y + 2, 1, hh - 4);
    this._text(g, text, x + 4, y + 4, "#7CFF6B");
  }

  _text(g, text, x, y, color, outline) {
    for (const [i, ch] of [...text].entries()) {
      const glyph = FONT[ch];
      if (!glyph) continue;
      for (let k = 0; k < 15; k++) {
        if (glyph[k] !== "1") continue;
        const gx = x + i * 4 + (k % 3);
        const gy = y + Math.floor(k / 3);
        if (outline) {
          g.fillStyle = outline;
          g.fillRect(gx + 1, gy + 1, 1, 1);
        }
        g.fillStyle = color;
        g.fillRect(gx, gy, 1, 1);
      }
      if (ch === "$") {
        g.fillStyle = color;
        g.fillRect(x + i * 4 + 1, y - 1, 1, 1);
        g.fillRect(x + i * 4 + 1, y + 5, 1, 1);
      }
    }
  }
}

// ------------------------------------------------------------------ primitivas
const FONT = {
  0: "111101101101111", 1: "010110010010111", 2: "111001111100111", 3: "111001111001111",
  4: "101101111001001", 5: "111100111001111", 6: "111100111101111", 7: "111001010010010",
  8: "111101111101111", 9: "111101111001111", $: "111100111001111", "+": "000010111010000",
};

// letras 3x5 para os outdoors
const LETTERS = {
  T: ["111", "010", "010", "010", "010"],
  A: ["010", "101", "111", "101", "101"],
  S: ["111", "100", "111", "001", "111"],
  K: ["101", "110", "100", "110", "101"],
  P: ["111", "101", "111", "100", "100"],
  R: ["110", "101", "110", "101", "101"],
  H: ["101", "101", "111", "101", "101"],
  2: ["111", "001", "111", "100", "111"],
  4: ["101", "101", "111", "001", "001"],
  5: ["111", "100", "111", "001", "111"],
  $: ["011", "110", "010", "011", "110"],
  B: ["110", "101", "111", "101", "110"],
  C: ["011", "100", "100", "100", "011"],
  D: ["110", "101", "101", "101", "110"],
  E: ["111", "100", "110", "100", "111"],
  F: ["111", "100", "110", "100", "100"],
  G: ["011", "100", "101", "101", "011"],
  I: ["111", "010", "010", "010", "111"],
  L: ["100", "100", "100", "100", "111"],
  M: ["101", "111", "111", "101", "101"],
  N: ["111", "101", "101", "101", "101"],
  O: ["010", "101", "101", "101", "010"],
  U: ["101", "101", "101", "101", "111"],
  Y: ["101", "101", "010", "010", "010"],
  Z: ["111", "001", "010", "100", "111"],
};

// joinha (like) em pixel art: 1 contorno, 2 mão, 3 punho da manga
const THUMB = [
  "......11....",
  ".....1221...",
  ".....1221...",
  "....12221...",
  "111122221111",
  "133122222221",
  "133122211111",
  "133122222221",
  "133122211111",
  "133122222221",
  "111111111111",
];
const HEART = ["11011", "11111", "01110", "00100"];
const LIKE_DUR = 3.2; // duração da animação do like, em segundos

function span(pts, yc) {
  let xl = Infinity;
  let xr = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    if ((yc >= y1 && yc < y2) || (yc >= y2 && yc < y1)) {
      const x = x1 + ((yc - y1) / (y2 - y1)) * (x2 - x1);
      xl = Math.min(xl, x);
      xr = Math.max(xr, x);
    }
  }
  return [xl, xr];
}

function yRange(pts) {
  let a = Infinity;
  let b = -Infinity;
  for (const [, y] of pts) {
    a = Math.min(a, y);
    b = Math.max(b, y);
  }
  return [Math.floor(a), Math.ceil(b)];
}

/** Preenche um polígono convexo linha a linha, sem suavização (pixels nítidos). */
function fillPoly(g, pts, color) {
  g.fillStyle = color;
  const [y0, y1] = yRange(pts);
  for (let y = y0; y < y1; y++) {
    const [xl, xr] = span(pts, y + 0.5);
    if (xr > xl) g.fillRect(Math.round(xl), y, Math.max(1, Math.round(xr) - Math.round(xl)), 1);
  }
}

/** Sombra pontilhada (xadrez) no chão, como nos jogos antigos. */
function shadow(view, g, x, y, sx, sy) {
  const pts = [view.P(x, y), view.P(x + sx, y), view.P(x + sx, y + sy), view.P(x, y + sy)];
  g.fillStyle = "rgba(0, 0, 0, 0.45)";
  const [y0, y1] = yRange(pts);
  for (let yy = y0; yy < y1; yy++) {
    const [xl, xr] = span(pts, yy + 0.5);
    for (let xx = Math.round(xl); xx < Math.round(xr); xx++) if ((xx + yy) % 2 === 0) g.fillRect(xx, yy, 1, 1);
  }
}

/** Caixa isométrica: topo e as duas faces viradas para a câmera (+y à esquerda, +x à direita). */
function box(view, g, x, y, z, sx, sy, sz, top, left, right) {
  frustum(view, g, x, y, z, sx, sy, sz, 0, top, left, right);
}

/** Caixa com o topo menor que a base (laterais inclinadas): carrocerias e cabines arredondadas. */
function frustum(view, g, x, y, z, sx, sy, sz, ins, top, left, right) {
  const P = (a, b, c) => view.P(a, b, c);
  const t = z + sz;
  fillPoly(g, [P(x, y + sy, z), P(x + sx, y + sy, z), P(x + sx - ins, y + sy - ins, t), P(x + ins, y + sy - ins, t)], left);
  fillPoly(g, [P(x + sx, y, z), P(x + sx, y + sy, z), P(x + sx - ins, y + sy - ins, t), P(x + sx - ins, y + ins, t)], right);
  fillPoly(g, [P(x + ins, y + ins, t), P(x + sx - ins, y + ins, t), P(x + sx - ins, y + sy - ins, t), P(x + ins, y + sy - ins, t)], top);
}

function line(g, x1, y1, x2, y2, color) {
  g.fillStyle = color;
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))));
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    g.fillRect(Math.round(x1 + (x2 - x1) * k), Math.round(y1 + (y2 - y1) * k), 1, 1);
  }
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, v + amt)).toString(16).padStart(2, "0");
  return `#${c((n >> 16) & 255)}${c((n >> 8) & 255)}${c(n & 255)}`;
}
