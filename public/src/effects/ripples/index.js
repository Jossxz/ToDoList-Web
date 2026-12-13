// Ondas de toque por tema. Para criar um tema novo, faça um arquivo com
// { duration, blend?, spawn?(x, y, theme), draw(ctx, fx, k, theme, age) } e registre aqui.
import grafite from "./grafite.js";
import viceCity from "./viceCity.js";
import gengar from "./gengar.js";
import equipeMis from "./equipeMis.js";
import natal from "./natal.js";
import claro from "./claro.js";
import aurora from "./aurora.js";
import plantacao from "./plantacao.js";
import cidadePixel from "./cidadePixel.js";
import estacionamento from "./estacionamento.js";

export const RIPPLES = {
  "Grafite": grafite,
  "Vice City": viceCity,
  "Gengar": gengar,
  "Equipe MIS": equipeMis,
  "Natal": natal,
  "Claro": claro,
  "Aurora": aurora,
  "Plantação": plantacao,
  "Cidade Pixel": cidadePixel,
  "Estacionamento": estacionamento,
};

export const DEFAULT_RIPPLE = grafite;
