// Tema Cidade Pixel: uma cidade em pixel art atrás do app. Prédios com janelas que
// acendem e apagam, cidadãos andando na calçada, carros na avenida e um estacionamento
// onde carros entram e saem das vagas. Desenhado em baixa resolução e ampliado sem
// suavizar (pixels nítidos), a ~15 quadros por segundo para poupar bateria.
import { h } from "../../core/dom.js";

const PX = 3; // tamanho de um "pixel" da cena em px de CSS
const FPS = 15;
const TABBAR = 62; // a rua fica logo acima da barra de abas

const SKY_TOP = "#0B0D1A";
const SKY_BOTTOM = "#1E1B3A";
const BUILDINGS = ["#232744", "#2A2E50", "#1F2340", "#2E2A4A", "#26304C"];
const BUILDINGS_FAR = ["#171A30", "#1A1D36", "#161830"];
const WINDOW_ON = ["#FFC94A", "#FFD978", "#FFE6A3", "#9EE7FF"];
const WINDOW_OFF = "#14172A";
const CAR_COLORS = ["#E5484D", "#3B82F6", "#22C55E", "#F59E0B", "#EC4899", "#F3F4F6", "#A855F7", "#06B6D4"];
const SHIRTS = ["#E5484D", "#3B82F6", "#22C55E", "#F59E0B", "#EC4899", "#A855F7", "#F3F4F6", "#06B6D4"];
const PANTS = ["#1E293B", "#334155", "#3F2E1E", "#1E3A5F", "#111827"];
const SKINS = ["#F1C27D", "#E0AC69", "#C68642", "#8D5524", "#FFDBAC"];
const HAIR = ["#1A1A1A", "#3B2314", "#8B5A2B", "#D4A017", "#B0B0B0"];

const CAR_W = 13;
const CAR_H = 6;

export class PixelCity {
  constructor() {
    this.canvas = h("canvas", { class: "pixel-city" });
    this.el = h("div", { class: "backdrop backdrop-pixel-city" }, this.canvas);
    this.running = false;
    this._onResize = () => this._resize();
    let seed = 20240917;
    this.rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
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
      this._update(step, now / 1000);
      this._draw(now / 1000);
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this._raf);
    window.removeEventListener("resize", this._onResize);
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

    // linhas da cena (em pixels da cena), de baixo para cima
    this.groundY = Math.floor((hh - TABBAR) / PX); // fim da rua
    this.roadTop = this.groundY - 14;
    this.laneA = this.roadTop + 1; // pista de cima: carros para a esquerda
    this.laneB = this.roadTop + 7; // pista de baixo: carros para a direita
    this.walkTop = this.roadTop - 5; // calçada
    this.baseY = this.walkTop; // pé dos prédios

    this._buildCity();
    this._buildStatic();
    if (!this.citizens) this._spawnPeople();
    if (!this.cars) this._spawnCars();
  }

  _buildCity() {
    const r = this.rnd;
    const lw = this.lw;
    // estacionamento numa posição fixa da tela (perto do meio)
    const slotsWanted = Math.max(2, Math.min(6, Math.floor(lw / 48)));
    const lotW = slotsWanted * (CAR_W + 3) + 4;
    const lotX = Math.max(4, Math.floor(lw * 0.58 - lotW / 2));
    this.lot = { x: lotX, w: lotW, top: this.baseY - 12, bottom: this.baseY };
    const slotCount = Math.floor((lotW - 4) / (CAR_W + 3));
    if (!this.slots || this.slots.length !== slotCount) {
      this.slots = Array.from({ length: slotCount }, (_, i) => ({
        x: lotX + 3 + i * (CAR_W + 3),
        car: r() < 0.6 ? this._newCar(0, 1) : null,
        reserved: false,
      }));
    } else {
      this.slots.forEach((s, i) => (s.x = lotX + 3 + i * (CAR_W + 3)));
    }

    // prédios do fundo (mais escuros) e da frente, sem cobrir o estacionamento
    this.far = [];
    for (let x = -4; x < lw; ) {
      const bw = 10 + Math.floor(r() * 18);
      this.far.push({ x, w: bw, h: 45 + Math.floor(r() * 60), c: BUILDINGS_FAR[Math.floor(r() * BUILDINGS_FAR.length)] });
      x += bw - 2;
    }
    this.blocks = [];
    for (let x = -2; x < lw; ) {
      const bw = 13 + Math.floor(r() * 12);
      if (x + bw > this.lot.x - 2 && x < this.lot.x + this.lot.w + 2) {
        x = this.lot.x + this.lot.w + 3;
        continue;
      }
      const bh = 28 + Math.floor(r() * 55);
      const b = {
        x, w: bw, h: bh,
        c: BUILDINGS[Math.floor(r() * BUILDINGS.length)],
        roof: r(),
        windows: [],
      };
      for (let wy = this.baseY - bh + 4; wy < this.baseY - 7; wy += 5) {
        for (let wx = x + 3; wx < x + bw - 4; wx += 4) {
          b.windows.push({ x: wx, y: wy, on: r() < 0.45, color: WINDOW_ON[Math.floor(r() * WINDOW_ON.length)] });
        }
      }
      b.door = x + Math.floor(bw / 2) - 1;
      this.blocks.push(b);
      x += bw + (r() < 0.3 ? 2 : 0);
    }
    this.stars = Array.from({ length: Math.floor(lw / 6) }, () => ({
      x: Math.floor(r() * lw),
      y: Math.floor(r() * Math.max(10, this.baseY - 90)),
      p: r() * 6.28,
    }));
    this.lamps = [];
    for (let x = 10; x < lw; x += 38) this.lamps.push(x);
  }

  // céu, prédios do fundo, rua e calçada não mudam: desenhados uma vez
  _buildStatic() {
    const c = document.createElement("canvas");
    c.width = this.lw;
    c.height = this.lh;
    const g = c.getContext("2d");
    const lw = this.lw;

    // céu em faixas (degradê em degraus, estilo pixel)
    const bands = 8;
    for (let i = 0; i < bands; i++) {
      g.fillStyle = mix(SKY_TOP, SKY_BOTTOM, i / (bands - 1));
      const y0 = Math.floor((this.baseY * i) / bands);
      g.fillRect(0, y0, lw, Math.ceil(this.baseY / bands) + 1);
    }
    // lua
    const mx = lw - 26;
    const my = Math.max(14, this.baseY - 120);
    g.fillStyle = "#F4F1DE";
    for (let y = -5; y <= 5; y++)
      for (let x = -5; x <= 5; x++) if (x * x + y * y <= 26) g.fillRect(mx + x, my + y, 1, 1);
    g.fillStyle = "#D9D4BA";
    g.fillRect(mx - 2, my - 1, 2, 2);
    g.fillRect(mx + 2, my + 2, 1, 1);

    for (const b of this.far) {
      g.fillStyle = b.c;
      g.fillRect(b.x, this.baseY - b.h, b.w, b.h);
    }

    // calçada
    g.fillStyle = "#3A3F5C";
    g.fillRect(0, this.walkTop, lw, this.roadTop - this.walkTop);
    g.fillStyle = "#4A5072";
    for (let x = 0; x < lw; x += 6) g.fillRect(x, this.walkTop, 1, this.roadTop - this.walkTop);
    g.fillStyle = "#5B6188";
    g.fillRect(0, this.roadTop - 1, lw, 1); // meio-fio
    // rua
    g.fillStyle = "#1C1E2B";
    g.fillRect(0, this.roadTop, lw, this.lh - this.roadTop);
    g.fillStyle = "#E8C547";
    for (let x = 0; x < lw; x += 10) g.fillRect(x, this.roadTop + 7, 5, 1);
    this.staticLayer = c;
  }

  _newCar(lane, dir) {
    const r = this.rnd;
    return {
      lane, dir,
      x: 0,
      speed: 14 + r() * 16,
      color: CAR_COLORS[Math.floor(r() * CAR_COLORS.length)],
      kind: r() < 0.2 ? "van" : "car",
      target: null,
      phase: "drive",
      t: 0,
    };
  }

  _spawnCars() {
    this.cars = [];
    for (let i = 0; i < Math.max(3, Math.floor(this.lw / 45)); i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const car = this._newCar(dir > 0 ? this.laneB : this.laneA, dir);
      car.x = this.rnd() * this.lw;
      this.cars.push(car);
    }
    this.parkTimer = 3;
  }

  _spawnPeople() {
    this.citizens = Array.from({ length: Math.max(4, Math.floor(this.lw / 28)) }, () => this._newCitizen(true));
  }

  _newCitizen(anywhere) {
    const r = this.rnd;
    const dir = r() < 0.5 ? 1 : -1;
    return {
      x: anywhere ? r() * this.lw : dir > 0 ? -4 : this.lw + 4,
      dir,
      speed: 5 + r() * 7,
      shirt: SHIRTS[Math.floor(r() * SHIRTS.length)],
      pants: PANTS[Math.floor(r() * PANTS.length)],
      skin: SKINS[Math.floor(r() * SKINS.length)],
      hair: HAIR[Math.floor(r() * HAIR.length)],
      tall: r() < 0.5 ? 1 : 0,
      row: Math.floor(r() * 2), // 0 = perto dos prédios, 1 = perto da rua
      pause: 0,
      step: 0,
    };
  }

  // ------------------------------------------------------------------ lógica
  _update(dt, t) {
    const r = this.rnd;
    const lw = this.lw;

    // janelas acendendo e apagando aos poucos
    if (r() < 0.6) {
      const b = this.blocks[Math.floor(r() * this.blocks.length)];
      const win = b && b.windows[Math.floor(r() * b.windows.length)];
      if (win) win.on = !win.on;
    }

    // cidadãos
    for (const p of this.citizens) {
      if (p.pause > 0) {
        p.pause -= dt;
        continue;
      }
      p.x += p.dir * p.speed * dt;
      p.step += p.speed * dt;
      if (r() < 0.004) p.pause = 1 + r() * 3; // para para olhar o celular
      if (p.x < -6 || p.x > lw + 6) Object.assign(p, this._newCitizen(false));
    }

    // carros na rua (e os que estão estacionando ou saindo)
    for (const car of this.cars) {
      if (car.phase === "drive") {
        const ahead = this.cars.find(
          (o) => o !== car && o.phase === "drive" && o.lane === car.lane && (o.x - car.x) * car.dir > 0 && (o.x - car.x) * car.dir < CAR_W + 4
        );
        if (!ahead) car.x += car.dir * car.speed * dt;
        if (car.target && Math.abs(car.x - car.target.x) < car.speed * dt + 0.5) {
          car.x = car.target.x;
          car.phase = "in";
          car.t = 0;
        }
        if (car.x < -CAR_W - 4 || car.x > lw + 4) {
          car.x = car.dir > 0 ? -CAR_W - 2 - r() * 30 : lw + 2 + r() * 30;
          car.color = CAR_COLORS[Math.floor(r() * CAR_COLORS.length)];
          car.kind = r() < 0.2 ? "van" : "car";
        }
      } else if (car.phase === "in" || car.phase === "out") {
        car.t += dt / 1.4;
        if (car.t >= 1) {
          if (car.phase === "in") {
            car.target.car = car;
            car.target.reserved = false;
            car.target = null;
            car.phase = "gone";
          } else {
            car.phase = "drive";
            car.target = null;
          }
        }
      }
    }
    this.cars = this.cars.filter((c) => c.phase !== "gone");

    // de tempos em tempos alguém estaciona ou sai de uma vaga
    this.parkTimer -= dt;
    if (this.parkTimer <= 0) {
      this.parkTimer = 2.5 + r() * 4;
      const full = this.slots.filter((s) => s.car && !s.reserved);
      const empty = this.slots.filter((s) => !s.car && !s.reserved);
      if (full.length && (r() < 0.5 || !empty.length)) {
        const s = full[Math.floor(r() * full.length)];
        const car = s.car;
        s.car = null;
        car.dir = r() < 0.5 ? 1 : -1;
        car.lane = car.dir > 0 ? this.laneB : this.laneA;
        car.x = s.x;
        car.phase = "out";
        car.t = 0;
        car.target = s;
        this.cars.push(car);
      } else if (empty.length) {
        const s = empty[Math.floor(r() * empty.length)];
        const candidates = this.cars.filter(
          (c) => c.phase === "drive" && !c.target && (s.x - c.x) * c.dir > 20
        );
        if (candidates.length) {
          const car = candidates[Math.floor(r() * candidates.length)];
          car.target = s;
          s.reserved = true;
        }
      }
    }
    // mantém um mínimo de carros circulando
    const driving = this.cars.filter((c) => c.phase === "drive").length;
    if (driving < Math.max(3, Math.floor(lw / 45))) {
      const dir = r() < 0.5 ? 1 : -1;
      const car = this._newCar(dir > 0 ? this.laneB : this.laneA, dir);
      car.x = dir > 0 ? -CAR_W - 2 - r() * 40 : lw + 2 + r() * 40;
      this.cars.push(car);
    }
  }

  // ------------------------------------------------------------------ desenho
  _draw(t) {
    const g = this.ctx;
    g.drawImage(this.staticLayer, 0, 0);

    // estrelas piscando
    for (const s of this.stars) {
      const a = 0.5 + 0.5 * Math.sin(t * 1.7 + s.p);
      g.fillStyle = a > 0.75 ? "#FFFFFF" : a > 0.3 ? "#9BA3C9" : "#3A4068";
      g.fillRect(s.x, s.y, 1, 1);
    }

    // prédios da frente
    for (const b of this.blocks) {
      const top = this.baseY - b.h;
      g.fillStyle = b.c;
      g.fillRect(b.x, top, b.w, b.h);
      g.fillStyle = shade(b.c, 18);
      g.fillRect(b.x, top, b.w, 1);
      g.fillStyle = shade(b.c, -12);
      g.fillRect(b.x + b.w - 1, top, 1, b.h);
      // detalhes no telhado
      if (b.roof < 0.33) {
        g.fillStyle = shade(b.c, -8);
        g.fillRect(b.x + 2, top - 3, 5, 3); // caixa d'água
      } else if (b.roof < 0.55) {
        g.fillStyle = "#6B7290";
        g.fillRect(b.x + Math.floor(b.w / 2), top - 6, 1, 6); // antena
        g.fillStyle = Math.sin(t * 3) > 0 ? "#FF4D4D" : "#5A1F2A";
        g.fillRect(b.x + Math.floor(b.w / 2), top - 7, 1, 1);
      }
      for (const w of b.windows) {
        g.fillStyle = w.on ? w.color : WINDOW_OFF;
        g.fillRect(w.x, w.y, 2, 2);
      }
      // porta
      g.fillStyle = "#14172A";
      g.fillRect(b.door, this.baseY - 5, 3, 5);
      g.fillStyle = "#FFC94A";
      g.fillRect(b.door + 2, this.baseY - 3, 1, 1);
    }

    this._drawLot(g, t);

    // postes de luz com brilho na calçada
    for (const lx of this.lamps) {
      g.fillStyle = "#59607F";
      g.fillRect(lx, this.walkTop - 14, 1, 14);
      g.fillRect(lx, this.walkTop - 14, 3, 1);
      g.fillStyle = "#FFE6A3";
      g.fillRect(lx + 2, this.walkTop - 13, 2, 1);
      // halo da lâmpada e mancha de luz na calçada
      g.fillStyle = "rgba(255, 230, 163, 0.35)";
      g.fillRect(lx + 1, this.walkTop - 14, 4, 3);
      g.fillStyle = "#4F5478";
      g.fillRect(lx - 3, this.walkTop, 10, this.roadTop - this.walkTop - 1);
    }

    // cidadãos (os de trás primeiro)
    const people = [...this.citizens].sort((a, b) => a.row - b.row);
    for (const p of people) this._drawCitizen(g, p);

    // carros
    for (const car of this.cars) {
      let y = car.lane;
      let x = car.x;
      if (car.phase === "in" || car.phase === "out") {
        const k = car.phase === "in" ? ease(car.t) : 1 - ease(car.t);
        const slotY = this.lot.bottom - CAR_H - 1;
        y = Math.round(car.lane + (slotY - car.lane) * k);
        x = car.target.x;
      }
      this._drawCar(g, Math.round(x), y, car, t);
    }
  }

  _drawLot(g, t) {
    const L = this.lot;
    g.fillStyle = "#24273A";
    g.fillRect(L.x, L.top, L.w, L.bottom - L.top);
    g.fillStyle = "#E8E8F0";
    for (let i = 0; i <= this.slots.length; i++) {
      const x = L.x + 1 + i * (CAR_W + 3);
      g.fillRect(x, L.top + 2, 1, L.bottom - L.top - 2);
    }
    // cerca de trás
    g.fillStyle = "#4A5072";
    g.fillRect(L.x, L.top - 1, L.w, 1);
    for (let x = L.x; x < L.x + L.w; x += 3) g.fillRect(x, L.top - 3, 1, 2);
    // placa "P"
    const sx = L.x + L.w - 9;
    const sy = L.top - 20;
    g.fillStyle = "#59607F";
    g.fillRect(sx + 3, sy + 8, 1, 10);
    g.fillStyle = "#2D6BFF";
    g.fillRect(sx, sy, 8, 9);
    g.fillStyle = "#FFFFFF";
    g.fillRect(sx + 2, sy + 2, 1, 5); // P
    g.fillRect(sx + 3, sy + 2, 2, 1);
    g.fillRect(sx + 5, sy + 3, 1, 1);
    g.fillRect(sx + 3, sy + 4, 2, 1);
    // contador de vagas livres piscando
    const free = this.slots.filter((s) => !s.car && !s.reserved).length;
    g.fillStyle = free ? (Math.sin(t * 4) > -0.3 ? "#22C55E" : "#14532D") : "#E5484D";
    g.fillRect(sx + 6, sy + 6, 1, 2);

    for (const s of this.slots) {
      if (s.car) this._drawCar(g, s.x, L.bottom - CAR_H - 1, s.car, t, true);
    }
  }

  _drawCar(g, x, y, car, t, parked = false) {
    const body = car.color;
    const dark = shade(body, -40);
    const front = car.dir > 0 ? 1 : -1;
    const fx = (dx, w = 1) => (front > 0 ? x + dx : x + CAR_W - dx - w); // espelha pelo sentido
    const px = (dx, dy, w, hh, c) => {
      g.fillStyle = c;
      g.fillRect(fx(dx, w), y + dy, w, hh);
    };
    if (car.kind === "van") {
      px(0, 0, 12, 4, body);
      px(12, 1, 1, 3, body);
      px(8, 1, 3, 1, "#9EE7FF");
      px(1, 1, 6, 1, dark);
    } else {
      px(3, 0, 7, 2, body); // cabine
      px(4, 1, 2, 1, "#9EE7FF"); // vidro de trás
      px(7, 1, 2, 1, "#9EE7FF"); // para-brisa
      px(0, 2, 13, 2, body);
    }
    px(0, 4, 13, 1, dark);
    // rodas
    px(2, 4, 2, 2, "#0B0B12");
    px(9, 4, 2, 2, "#0B0B12");
    // faróis e lanternas
    px(12, 2, 1, 1, parked ? "#6B6B5A" : "#FFF4B0");
    px(0, 2, 1, 1, parked ? "#5A2020" : "#FF3B3B");
    if (!parked) {
      g.fillStyle = "rgba(255, 244, 176, 0.45)";
      if (front > 0) g.fillRect(x + CAR_W, y + 2, 4, 1);
      else g.fillRect(x - 4, y + 2, 4, 1);
      g.fillStyle = "rgba(255, 244, 176, 0.2)";
      if (front > 0) g.fillRect(x + CAR_W + 4, y + 2, 4, 1);
      else g.fillRect(x - 8, y + 2, 4, 1);
    }
  }

  _drawCitizen(g, p) {
    const x = Math.round(p.x);
    const foot = this.roadTop - 1 - (p.row ? 0 : 2);
    const hgt = 7 + p.tall;
    const top = foot - hgt;
    const walking = p.pause <= 0;
    const frame = walking ? Math.floor(p.step / 2) % 2 : 0;
    // cabelo e cabeça
    g.fillStyle = p.hair;
    g.fillRect(x, top, 3, 1);
    g.fillStyle = p.skin;
    g.fillRect(x, top + 1, 3, 2);
    g.fillStyle = "#0B0B12";
    g.fillRect(p.dir > 0 ? x + 2 : x, top + 1, 1, 1); // olho
    // corpo
    g.fillStyle = p.shirt;
    g.fillRect(x, top + 3, 3, 2 + p.tall);
    // braço / celular
    if (!walking) {
      g.fillStyle = "#9EE7FF";
      g.fillRect(p.dir > 0 ? x + 3 : x - 1, top + 3, 1, 1);
    }
    // pernas
    g.fillStyle = p.pants;
    if (frame === 0) {
      g.fillRect(x, foot - 2, 1, 2);
      g.fillRect(x + 2, foot - 2, 1, 2);
    } else {
      g.fillRect(x + 1, foot - 2, 1, 2);
    }
  }
}

// ------------------------------------------------------------------ utilidades
function ease(k) {
  return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(r, g, b) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

function shade(hex, amt) {
  const [r, g, b] = hexToRgb(hex);
  return toHex(r + amt, g + amt, b + amt);
}

function mix(a, b, k) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return toHex(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k);
}
