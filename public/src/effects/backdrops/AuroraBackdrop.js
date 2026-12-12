// Fundo em movimento do tema Aurora: faixas de luz desfocadas deslizando em sentidos
// opostos (parecem se misturar) e partículas subindo. Tudo em CSS, animado pela GPU.
import { h } from "../../core/dom.js";

// cor, centro x/y (%), largura/altura (% da tela), giro, duração do deslize (s), sentido
const BLOBS = [
  ["#2DD4BF", 30, 34, 70, 34, -24, 23, 1],
  ["#3B82F6", 72, 64, 62, 37, 18, 32, -1],
  ["#8B5CF6", 68, 30, 72, 37, 28, 27, 1],
  ["#EC4899", 28, 72, 56, 36, -14, 21, -1],
  ["#34D399", 50, 46, 84, 29, -8, 35, 1],
];
const PARTICLES = ["#CFFAFE", "#DDD6FE", "#BFDBFE", "#FBCFE8", "#99F6E4"];

export class AuroraBackdrop {
  constructor() {
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    this.el = h(
      "div",
      { class: "backdrop backdrop-aurora" },
      ...BLOBS.map(([color, x, y, w, hh, rot, dur, dir]) =>
        h("div", {
          class: "aurora-blob",
          style: {
            left: `${x - w / 2}%`,
            top: `${y - hh / 2}%`,
            width: `${w}%`,
            height: `${hh}%`,
            background: `radial-gradient(closest-side, ${color}cc, ${color}00)`,
            "--rot": `${rot}deg`,
            animationDuration: `${dur}s, ${dur * 0.43}s`,
            animationDirection: dir > 0 ? "alternate, alternate" : "alternate-reverse, alternate",
          },
        })
      ),
      ...Array.from({ length: 30 }, () =>
        h("span", {
          class: "aurora-particle",
          style: {
            left: `${rnd() * 100}%`,
            width: `${2 + rnd() * 2.6}px`,
            height: `${2 + rnd() * 2.6}px`,
            background: PARTICLES[Math.floor(rnd() * PARTICLES.length)],
            opacity: (0.3 + rnd() * 0.5).toFixed(2),
            animationDuration: `${40 + rnd() * 40}s`,
            animationDelay: `${-rnd() * 80}s`,
          },
        })
      )
    );
  }
}
