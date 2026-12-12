// Ponte com o Android (Capacitor). No navegador tudo vira "não faz nada".

const cap = window.Capacitor;
const plugins = (cap && cap.Plugins) || {};

export const isNative = !!(cap && cap.isNativePlatform && cap.isNativePlatform());

export function haptic(style = "LIGHT") {
  try {
    if (plugins.Haptics) plugins.Haptics.impact({ style });
    else if (navigator.vibrate) navigator.vibrate(style === "LIGHT" ? 8 : 18);
  } catch {
    /* sem vibração */
  }
}

/** Botão "voltar" do Android. O handler devolve true se tratou o evento. */
export function onBackButton(handler) {
  if (!plugins.App) return;
  plugins.App.addListener("backButton", () => {
    if (!handler()) plugins.App.exitApp();
  });
}

export function onResume(handler) {
  if (plugins.App) plugins.App.addListener("resume", handler);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") handler();
  });
}

export function onPause(handler) {
  if (plugins.App) plugins.App.addListener("pause", handler);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") handler();
  });
}

export function setStatusBar(color, lightTheme) {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", color);
  try {
    if (plugins.StatusBar) {
      plugins.StatusBar.setBackgroundColor({ color });
      // DARK = texto claro (fundo escuro); LIGHT = texto escuro (fundo claro)
      plugins.StatusBar.setStyle({ style: lightTheme ? "LIGHT" : "DARK" });
    }
  } catch {
    /* sem barra de status nativa */
  }
}
