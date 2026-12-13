// Tema Estacionamento: um estacionamento em visão isométrica, no estilo dos jogos de
// construção e simulação dos anos 90 (chão em losangos, sombras pontilhadas, casinhas
// e árvores em blocos). Carros passam na avenida, entram pela cancela, procuram vaga,
// estacionam e depois saem pagando na cabine ("+$" sobe e o caixa do painel aumenta).
// Tudo é desenhado em baixa resolução, com polígonos preenchidos pixel a pixel (sem
// suavização), e ampliado com pixels nítidos, a ~15 quadros por segundo.
import { h } from "../../core/dom.js";

const PX = 3;
const FPS = 15;
const TABBAR = 62;
const TW = 14; // largura do losango do chão
const TH = 7; // altura do losango do chão
const ZH = 9; // pixels de altura por unidade de z

const PAL = {
  grass: ["#5E9E3C", "#558F36", "#4A8030"],
  asphalt: ["#5E5F6B", "#575864"],
  street: ["#4A4B56", "#45464F"],
  walk: ["#BDB5A0", "#ACA48F"],
  line: "#F2F0E2",
  yellow: "#F7D038",
  hedge: ["#2F6B2C", "#3D8336", "#275A25"],
  water: ["#3D7FC4", "#4A8FD6"],
};
const CAR_COLORS = ["#D8403A", "#3A6FD8", "#2FA34B", "#E89A2B", "#D64C9A", "#ECECEC", "#8A4FD0", "#22A3B8", "#3B3F4A", "#E6C229"];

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

  // ------------------------------------------------------------------ projeção
  // mundo (x, y em casas; z em andares) -> tela
  P(x, y, z = 0) {
    return [this.ox + ((x - y) * TW) / 2, this.oy + ((x + y) * TH) / 2 - z * ZH];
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

    // planta do estacionamento (em casas). A avenida corre ao longo de x.
    const S = 0; // avenida: y de 0 a 2
    this.S = S;
    // quantas vagas cabem na largura da tela (o lote todo fica visível)
    const nSlots = Math.max(4, Math.min(12, Math.floor(this.lw / (TW / 2) - 7 - 5.6)));
    this.E0 = 0; // faixa de entrada: x de 0 a 1
    this.slotX0 = 2.2;
    this.E1 = this.slotX0 + nSlots + 1.2; // faixa de saída
    this.lotX0 = -0.6;
    this.lotX1 = this.E1 + 1.6;
    // o centro do lote fica no meio da tela, um pouco acima da barra de abas
    const cx = (this.lotX0 + this.lotX1) / 2;
    const cy = S - 4;
    this.ox = 0;
    this.oy = 0;
    const [px, py] = this.P(cx, cy);
    const groundY = (hh - TABBAR) / PX;
    this.ox = Math.round(this.lw / 2 - px);
    this.oy = Math.round(groundY - 70 - py);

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
          car: prev ? prev.car : r() < 0.6 ? this._newCar() : null,
          reserved: false,
        });
      }
    }

    // área visível em casas (com folga) para o chão e o cenário
    this.range = Math.ceil((this.lw / TW + this.lh / TH) * 1.1) + 4;
    this._scenery();

    if (!this.cars) {
      this.cars = [];
      for (let i = 0; i < 3; i++) {
        const c = this._streetCar(r() < 0.5 ? 1 : -1);
        c.x = cx + (r() - 0.5) * this.range;
        this.cars.push(c);
      }
      this.timer = 1;
    }
    this.gateIn = this.gateIn || 0;
    this.gateOut = this.gateOut || 0;
    this._buildStatic();
  }

  _tile(x, y) {
    const S = this.S;
    if (y >= S && y < S + 2) return "street";
    if (y === S - 1 || y === S + 2) return "walk";
    if (y >= S - 7 && y <= S - 2 && x >= Math.floor(this.lotX0) && x < Math.ceil(this.lotX1)) return "lot";
    const p = this.pond;
    if (p && x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h) return "water";
    return "grass";
  }

  _scenery() {
    const r = this.rnd;
    const S = this.S;
    const cx = Math.round((this.lotX0 + this.lotX1) / 2);
    const R = this.range;
    this.props = [];
    const houseColors = [
      ["#E8D8B0", "#C9B58C", "#B5462F", "#8E3422"],
      ["#D9E4EC", "#B3C2CF", "#3F6E9E", "#2F5578"],
      ["#F0E0C8", "#D2BE9F", "#5E8A3A", "#476B2B"],
      ["#F2D7D0", "#D4B4AC", "#7A4A8E", "#5C376C"],
    ];
    const addHouse = (x, y) =>
      this.props.push({ type: "house", x, y, w: 2, d: 2, c: houseColors[Math.floor(r() * houseColors.length)] });
    // casinhas do outro lado da avenida
    for (let x = cx - R; x < cx + R; x += 4 + Math.floor(r() * 2)) {
      addHouse(x, S + 4);
      if (r() < 0.8) this.props.push({ type: "tree", x: x + 3.2, y: S + 4.6 + r() });
    }
    // casinhas ao lado do estacionamento
    for (let x = cx - R; x < cx + R; x += 4 + Math.floor(r() * 3)) {
      if (x + 3 > this.lotX0 && x < this.lotX1 + 1) continue;
      addHouse(x, S - 6);
    }
    // escritório do estacionamento atrás da cerca viva
    this.props.push({
      type: "house", x: cx - 1, y: S - 11, w: 3, d: 2, office: true,
      c: ["#E6E6EA", "#C4C4CC", "#4A4F5E", "#383C48"],
    });
    // lago e árvores ao fundo
    this.pond = { x: cx + 4, y: S - 15, w: 4, h: 3 };
    for (let y = S - 10; y > S - R; y -= 2) {
      for (let x = cx - R; x < cx + R; x += 2) {
        if (r() < 0.22) {
          const tx = x + r();
          const ty = y + r();
          const p = this.pond;
          const inPond = tx > p.x - 1 && tx < p.x + p.w + 0.5 && ty > p.y - 1 && ty < p.y + p.h + 0.5;
          const nearOffice = tx > cx - 2.5 && tx < cx + 3 && ty > S - 12.5 && ty < S - 8;
          if (!inPond && !nearOffice) this.props.push({ type: "tree", x: tx, y: ty });
        }
      }
    }
    for (let y = S + 7; y < S + R; y += 3)
      for (let x = cx - R; x < cx + R; x += 3) if (r() < 0.35) this.props.push({ type: "tree", x: x + r() * 2, y: y + r() });
    // o que fica atrás de tudo que se mexe vai para a camada fixa
    this.backProps = this.props.filter((p) => p.y + (p.d || 0) < S - 7.5);
    this.frontProps = this.props.filter((p) => p.y + (p.d || 0) >= S - 7.5);
  }

  _newCar() {
    const r = Math.random; // cores variadas de verdade a cada carro
    return {
      color: CAR_COLORS[Math.floor(r() * CAR_COLORS.length)],
      kind: r() < 0.2 ? "van" : "car",
    };
  }

  _streetCar(dir) {
    const r = this.rnd;
    const c = this._newCar();
    const cx = (this.lotX0 + this.lotX1) / 2;
    const far = this.range * 0.6;
    return Object.assign(c, {
      x: dir > 0 ? cx - far - r() * 6 : cx + far + r() * 6,
      y: dir > 0 ? this.S + 1.5 : this.S + 0.5,
      hx: dir, // direção (hx, hy) em casas
      hy: 0,
      speed: 2.2 + r() * 1.2, // casas por segundo
      path: null,
      wait: 0,
    });
  }

  // ------------------------------------------------------------------ camada fixa
  _buildStatic() {
    const c = document.createElement("canvas");
    c.width = this.lw;
    c.height = this.lh;
    const g = c.getContext("2d");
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
    const back = [...this.backProps].sort((a, b) => a.x + a.y - (b.x + b.y));
    for (const p of back) this._prop(g, p);
    this.staticLayer = c;
  }

  _groundTile(g, x, y) {
    const kind = this._tile(x, y);
    const pts = [this.P(x, y), this.P(x + 1, y), this.P(x + 1, y + 1), this.P(x, y + 1)];
    const hash = Math.abs((x * 73856093) ^ (y * 19349663)) >>> 0;
    const look = {
      grass: [PAL.grass[hash % 2], PAL.grass[2]],
      street: PAL.street,
      walk: PAL.walk,
      lot: PAL.asphalt,
      water: PAL.water,
    }[kind];
    fillPoly(g, pts, look[0]);
    // textura pontilhada (dither) típica dos jogos antigos
    const [ax, ay] = pts[0];
    g.fillStyle = look[1];
    for (let i = 0; i < 6; i++) {
      const hx = (hash >> (i * 3)) % 9;
      const hy = (hash >> (i * 2 + 1)) % 5;
      g.fillRect(Math.round(ax - 4 + hx), Math.round(ay + 1 + hy), 1, 1);
    }
    if (kind === "walk") {
      const [bx, by] = this.P(x, y + 1);
      const [ex, ey] = this.P(x + 1, y + 1);
      line(g, bx, by, ex, ey, PAL.walk[1]);
    }
  }

  _markings(g) {
    const S = this.S;
    const half = this.slots.length / 2;
    // faixa amarela tracejada no meio da avenida
    const cx = (this.lotX0 + this.lotX1) / 2;
    for (let x = Math.floor(cx - this.range); x < cx + this.range; x++) {
      const [ax, ay] = this.P(x + 0.15, S + 1);
      const [bx, by] = this.P(x + 0.6, S + 1);
      line(g, ax, ay, bx, by, PAL.yellow);
    }
    // divisórias das vagas
    for (let i = 0; i <= half; i++) {
      const x = this.slotX0 + i;
      for (const [y0, y1] of [[S - 7, S - 5.2], [S - 2.8, S - 1]]) {
        const [ax, ay] = this.P(x, y0);
        const [bx, by] = this.P(x, y1);
        line(g, ax, ay, bx, by, PAL.line);
      }
    }
    for (const y of [S - 7, S - 1]) {
      const [ax, ay] = this.P(this.slotX0, y);
      const [bx, by] = this.P(this.slotX0 + half, y);
      line(g, ax, ay, bx, by, PAL.line);
    }
    // faixas de entrada e saída (amarelo tracejado) e setas
    for (const ex of [this.E0, this.E1]) {
      for (let y = S - 5; y < S - 1; y += 0.7) {
        for (const xx of [ex - 0.1, ex + 1.1]) {
          const [ax, ay] = this.P(xx, y);
          const [bx, by] = this.P(xx, y + 0.35);
          line(g, ax, ay, bx, by, PAL.yellow);
        }
      }
    }
    this._arrow(g, this.E0 + 0.5, S - 2.6, -1);
    this._arrow(g, this.E1 + 0.5, S - 3.4, 1);
    // tracejado do corredor
    for (let x = this.slotX0; x < this.slotX0 + half; x += 0.8) {
      const [ax, ay] = this.P(x, S - 4);
      const [bx, by] = this.P(x + 0.35, S - 4);
      line(g, ax, ay, bx, by, "#7A7B86");
    }
    // cerca viva atrás do estacionamento
    for (let x = Math.floor(this.lotX0); x < Math.ceil(this.lotX1); x++) {
      box(this, g, x, S - 8, 0, 1, 0.7, 0.35, PAL.hedge[1], PAL.hedge[0], PAL.hedge[2]);
      const [tx, ty] = this.P(x + 0.5, S - 7.65, 0.35);
      g.fillStyle = "#56A04A";
      g.fillRect(Math.round(tx) - 2, Math.round(ty), 1, 1);
      g.fillRect(Math.round(tx) + 2, Math.round(ty) + 1, 1, 1);
    }
  }

  _arrow(g, x, y, dir) {
    // seta pintada no chão apontando para y negativo (dir -1) ou positivo (dir 1)
    const tip = this.P(x, y + dir * 0.7);
    const l = this.P(x - 0.3, y + dir * 0.25);
    const rr = this.P(x + 0.3, y + dir * 0.25);
    fillPoly(g, [tip, l, rr], PAL.line);
    fillPoly(g, [this.P(x - 0.1, y + dir * 0.25), this.P(x + 0.1, y + dir * 0.25), this.P(x + 0.1, y - dir * 0.5), this.P(x - 0.1, y - dir * 0.5)], PAL.line);
  }

  // ------------------------------------------------------------------ lógica
  _update(dt) {
    const r = this.rnd;
    this.gateIn = Math.max(0, this.gateIn - dt);
    this.gateOut = Math.max(0, this.gateOut - dt);
    if (this.shown < this.money) this.shown = Math.min(this.money, this.shown + Math.max(1, Math.ceil((this.money - this.shown) * dt * 3)));

    for (const car of this.cars) {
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
            this.pops.push({ sx, sy, t: 0, text: `+$${fee}` });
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
      // carro só passando (freia atrás de outro na mesma pista)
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

    for (const p of this.pops) p.t += dt;
    this.pops = this.pops.filter((p) => p.t < 1.8);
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
    g.drawImage(this.staticLayer, 0, 0);
    const S = this.S;

    // tudo que tem altura entra numa lista e é desenhado de trás para frente
    const items = [];
    for (const s of this.slots) if (s.car) items.push({ d: s.x + s.y, f: () => this._car(g, s.x, s.y, 0, s.row === "A" ? -1 : 1, s.car) });
    for (const c of this.cars) items.push({ d: c.x + c.y, f: () => this._car(g, c.x, c.y, c.hx, c.hy, c) });
    for (const p of this.frontProps) items.push({ d: p.x + p.y + (p.w || 0) + (p.d || 0) - 0.5, f: () => this._prop(g, p) });
    items.push({ d: this.E0 + 1.4 + S - 1.3, f: () => this._booth(g, this.E0 + 1.15, S - 1.6, this.gateIn > 0, t) });
    items.push({ d: this.E1 - 0.6 + S - 2.3, f: () => this._booth(g, this.E1 - 0.75, S - 2.6, this.gateOut > 0, t) });
    items.sort((a, b) => a.d - b.d);
    for (const it of items) it.f();

    this._panel(g);

    for (const p of this.pops) {
      const k = p.t / 1.8;
      if (k > 0.75 && Math.floor(p.t * 10) % 2) continue; // pisca antes de sumir
      this._text(g, p.text, Math.round(p.sx - 8), Math.round(p.sy - 12 - k * 16), "#7CFF6B", "#123A10");
    }
  }

  _car(g, x, y, hx, hy, car) {
    const along = hx !== 0;
    const L = 0.86;
    const W = 0.46;
    const sx = along ? L : W;
    const sy = along ? W : L;
    const x0 = x - sx / 2;
    const y0 = y - sy / 2;
    shadow(this, g, x0 + 0.08, y0 + 0.08, sx, sy);
    const body = car.color;
    box(this, g, x0, y0, 0.06, sx, sy, 0.26, shade(body, 30), shade(body, -10), shade(body, -45));
    // cabine (mais curta, deslocada para trás)
    const cabL = car.kind === "van" ? 0.62 : 0.42;
    const back = car.kind === "van" ? 0.04 : 0.14;
    let cx0 = x0 + 0.05;
    let cy0 = y0 + 0.05;
    let csx = sx - 0.1;
    let csy = sy - 0.1;
    if (along) {
      csx = cabL;
      cx0 = hx > 0 ? x0 + back : x0 + sx - back - cabL;
    } else {
      csy = cabL;
      cy0 = hy > 0 ? y0 + back : y0 + sy - back - cabL;
    }
    box(this, g, cx0, cy0, 0.32, csx, csy, 0.2, shade(body, 45), "#7FB6DE", "#4F7FA8");
    // faróis (frente virada para a câmera) ou lanterna (traseira virada)
    const dot = (a, b) => g.fillRect(Math.round(a), Math.round(b), 1, 1);
    if (hx > 0) {
      g.fillStyle = "#FFF6C0";
      dot(...this.P(x0 + sx, y0 + 0.1, 0.2));
      dot(...this.P(x0 + sx, y0 + sy - 0.12, 0.2));
    } else if (hy > 0) {
      g.fillStyle = "#FFF6C0";
      dot(...this.P(x0 + 0.1, y0 + sy, 0.2));
      dot(...this.P(x0 + sx - 0.12, y0 + sy, 0.2));
    } else if (hx < 0) {
      g.fillStyle = "#FF3B30";
      dot(...this.P(x0 + sx, y0 + 0.1, 0.2));
      dot(...this.P(x0 + sx, y0 + sy - 0.12, 0.2));
    } else {
      g.fillStyle = "#FF3B30";
      dot(...this.P(x0 + 0.1, y0 + sy, 0.2));
      dot(...this.P(x0 + sx - 0.12, y0 + sy, 0.2));
    }
  }

  _booth(g, x, y, open, t) {
    shadow(this, g, x + 0.1, y + 0.1, 0.6, 0.6);
    box(this, g, x, y, 0, 0.6, 0.6, 0.62, "#ECECEC", "#D4D4DA", "#A9A9B4");
    const [wx, wy] = this.P(x + 0.12, y + 0.6, 0.48);
    g.fillStyle = "#6FB2E6";
    g.fillRect(Math.round(wx), Math.round(wy), 4, 2);
    box(this, g, x - 0.05, y - 0.05, 0.62, 0.7, 0.7, 0.08, "#D8403A", "#B8322D", "#8E2622");
    // cancela: barra listrada ao longo de x, ou levantada
    const px = x - 0.05;
    const py = y + 0.62;
    const [bx, by] = this.P(px, py, 0.35);
    if (open) {
      for (let i = 0; i < 8; i++) {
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
    const [lx, ly] = this.P(x + 0.6, y + 0.6, 0.62);
    g.fillRect(Math.round(lx) - 1, Math.round(ly) - 1, 1, 1);
  }

  _prop(g, p) {
    if (p.type === "tree") return this._tree(g, p.x, p.y);
    // casinha: paredes, telhado de duas águas, porta e janelas
    const { x, y, w, d, c } = p;
    shadow(this, g, x + 0.2, y + 0.2, w, d);
    const wallH = p.office ? 1.1 : 0.9;
    box(this, g, x, y, 0, w, d, wallH, c[0], c[0], c[1]);
    for (let i = 0.25; i < w - 0.3; i += 0.6) {
      const [a, b] = this.P(x + i, y + d, wallH * 0.78);
      g.fillStyle = "#6FA8D8";
      g.fillRect(Math.round(a), Math.round(b), 3, 3);
      g.fillStyle = "#E9F3FB";
      g.fillRect(Math.round(a), Math.round(b), 1, 1);
    }
    g.fillStyle = "#5F8FB8";
    for (let i = 0.35; i < d - 0.3; i += 0.8) {
      const [a, b] = this.P(x + w, y + i, wallH * 0.78);
      g.fillRect(Math.round(a), Math.round(b), 2, 3);
    }
    const [dx0, dy0] = this.P(x + w * 0.62, y + d, wallH * 0.45);
    g.fillStyle = "#6B4A2E";
    g.fillRect(Math.round(dx0), Math.round(dy0), 3, 5);
    if (p.office) {
      box(this, g, x - 0.05, y - 0.05, wallH, w + 0.1, d + 0.1, 0.12, c[2], c[2], c[3]);
      // letreiro "P" no telhado do escritório
      const [sx, sy] = this.P(x + w * 0.5, y + d * 0.5, wallH + 1.1);
      const [, base] = this.P(x + w * 0.5, y + d * 0.5, wallH + 0.12);
      g.fillStyle = "#6B6E7A";
      g.fillRect(Math.round(sx) + 3, Math.round(sy) + 9, 1, Math.max(0, Math.round(base - sy - 9)));
      g.fillStyle = "#2D5BD6";
      g.fillRect(Math.round(sx) - 1, Math.round(sy), 9, 9);
      g.fillStyle = "#F2F2F2";
      g.fillRect(Math.round(sx) + 1, Math.round(sy) + 2, 1, 5);
      g.fillRect(Math.round(sx) + 2, Math.round(sy) + 2, 2, 1);
      g.fillRect(Math.round(sx) + 4, Math.round(sy) + 3, 1, 1);
      g.fillRect(Math.round(sx) + 2, Math.round(sy) + 4, 2, 1);
      return;
    }
    // telhado de duas águas (cumeeira ao longo de x)
    const z0 = wallH;
    const z1 = wallH + 0.55;
    const o = 0.12;
    const A = this.P(x - o, y - o, z0);
    const B = this.P(x + w + o, y - o, z0);
    const C = this.P(x + w + o, y + d + o, z0);
    const D = this.P(x - o, y + d + o, z0);
    const R1 = this.P(x - o, y + d / 2, z1);
    const R2 = this.P(x + w + o, y + d / 2, z1);
    fillPoly(g, [A, B, R2, R1], c[3]);
    fillPoly(g, [this.P(x + w, y, z0), this.P(x + w, y + d, z0), this.P(x + w, y + d / 2, z1 - 0.05)], c[1]);
    fillPoly(g, [R1, R2, C, D], c[2]);
    line(g, R1[0], R1[1], R2[0], R2[1], shade(c[2], 35));
  }

  _tree(g, x, y) {
    shadow(this, g, x - 0.1, y + 0.05, 0.7, 0.5);
    box(this, g, x - 0.06, y - 0.06, 0, 0.12, 0.12, 0.35, "#7A5230", "#7A5230", "#5A3A20");
    const [cx, cy] = this.P(x, y, 0.95);
    const blob = (bx, by, rad, col) => {
      g.fillStyle = col;
      for (let yy = -rad; yy <= rad; yy++) {
        const half = Math.round(Math.sqrt(rad * rad - yy * yy) * 1.2);
        g.fillRect(Math.round(bx - half), Math.round(by + yy), half * 2 + 1, 1);
      }
    };
    blob(cx, cy + 1, 4, "#2A6A2A");
    blob(cx - 1, cy - 1, 3, "#3A8A36");
    blob(cx + 1, cy - 2, 2, "#4FA544");
    g.fillStyle = "#6CC25A";
    g.fillRect(Math.round(cx), Math.round(cy - 3), 1, 1);
    g.fillRect(Math.round(cx - 2), Math.round(cy - 1), 1, 1);
  }

  _panel(g) {
    // painel em relevo (estilo interface dos anos 90) com o caixa do estacionamento
    const text = `$${Math.floor(this.shown)}`;
    const w = text.length * 4 + 9;
    const hh = 13;
    const [ax, ay] = this.P(this.lotX0, this.S - 8, 0);
    const x = Math.max(2, Math.round(ax) - w - 4);
    const y = Math.round(ay) - hh;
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

/** Limites esquerdo e direito de um polígono convexo na linha yc. */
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
  const P = (a, b, c) => view.P(a, b, c);
  fillPoly(g, [P(x, y + sy, z), P(x + sx, y + sy, z), P(x + sx, y + sy, z + sz), P(x, y + sy, z + sz)], left);
  fillPoly(g, [P(x + sx, y, z), P(x + sx, y + sy, z), P(x + sx, y + sy, z + sz), P(x + sx, y, z + sz)], right);
  fillPoly(g, [P(x, y, z + sz), P(x + sx, y, z + sz), P(x + sx, y + sy, z + sz), P(x, y + sy, z + sz)], top);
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
