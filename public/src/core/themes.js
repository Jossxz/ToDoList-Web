// Paletas de cores dos temas.

export const GARDEN_THEME = "Plantação";

export const THEMES = {
  "Grafite": {
    bg: "#0F1115", surface: "#171A21", surface2: "#1F232C",
    text: "#E8EAF0", muted: "#7C8392", border: "#232833",
    accent: "#6C8CFF", accent_hover: "#869FFF", accent_fg: "#0B0D12",
    danger: "#E5484D",
  },
  "Vice City": {
    bg: "#0D0A14", surface: "#151020", surface2: "#1E1730",
    text: "#F3EEFF", muted: "#8D82AB", border: "#241B38",
    accent: "#FF4FA3", accent_hover: "#FF70B5", accent_fg: "#1A0A14",
    danger: "#FF5C6C",
  },
  "Gengar": {
    bg: "#120B1C", surface: "#1A1129", surface2: "#241838",
    text: "#F1E8FF", muted: "#9A86BD", border: "#2B1D44",
    accent: "#A87BFF", accent_hover: "#BC97FF", accent_fg: "#14091F",
    danger: "#FF6B8A",
  },
  "Equipe MIS": {
    bg: "#0A1524", surface: "#0F1D31", surface2: "#162840",
    text: "#EAF2FC", muted: "#7F9CC0", border: "#1B3252",
    accent: "#2D9CFF", accent_hover: "#55B0FF", accent_fg: "#04111F",
    danger: "#F0616D",
  },
  "Natal": {
    bg: "#0B1712", surface: "#112019", surface2: "#172B21",
    text: "#F3FAF5", muted: "#8DB3A0", border: "#1D3829",
    accent: "#E5484D", accent_hover: "#F06666", accent_fg: "#FFFFFF",
    danger: "#E5484D",
  },
  "Claro": {
    bg: "#F6F7F9", surface: "#FFFFFF", surface2: "#EEF0F4",
    text: "#14161B", muted: "#6B7280", border: "#E3E6EC",
    accent: "#3B6CFF", accent_hover: "#5A84FF", accent_fg: "#FFFFFF",
    danger: "#D93B44",
  },
  "Aurora": {
    bg: "#0B1020", surface: "#18224A", surface2: "#232F5E",
    text: "#F2F6FF", muted: "#A3AED6", border: "#3A4A85",
    accent: "#5EEAD4", accent_hover: "#8CF2E2", accent_fg: "#062421",
    danger: "#FF6B81",
  },
  "Cidade Pixel": {
    bg: "#11132A", surface: "#1A1D38", surface2: "#242849",
    text: "#EEF1FF", muted: "#8A90B8", border: "#2E3358",
    accent: "#FFC94A", accent_hover: "#FFD978", accent_fg: "#1A1405",
    danger: "#FF5A5F",
  },
  "Estacionamento": {
    bg: "#1B2B4A", surface: "#22375E", surface2: "#2B4473",
    text: "#F3F6FF", muted: "#A7B6D9", border: "#3C5A92",
    accent: "#7CFF6B", accent_hover: "#A2FF95", accent_fg: "#0E2A12",
    danger: "#FF6A5A",
  },
  [GARDEN_THEME]: {
    bg: "#121c16", surface: "#1b2a21", surface2: "#24372b",
    text: "#e6f0df", muted: "#8ea594", border: "#31493a",
    accent: "#7cc96c", accent_hover: "#69b85a", accent_fg: "#0e1a10",
    danger: "#d9664c",
  },
};

export const LIGHT_THEMES = new Set(["Claro"]);

export const DEFAULT_THEME = "Grafite";

export const THEME_ALIASES = {
  "Vice City HUD": "Vice City",
  "Gengar Shadow": "Gengar",
  "Equipe Analistas MIS": "Equipe MIS",
  "Noite de Natal": "Natal",
  "Windows 98 Pixel": "Grafite",
};

export const CATEGORY_PALETTE = [
  "#6C8CFF", "#22C55E", "#F59E0B", "#EC4899", "#06B6D4", "#A855F7", "#EF4444",
];

export function resolveTheme(key) {
  const k = THEME_ALIASES[key] || key;
  return THEMES[k] ? k : DEFAULT_THEME;
}
