// Ponto de entrada do app.
import { App } from "./components/App.js";
import { isNative } from "./core/native.js";

window.tasksApp = new App(document.getElementById("app"));

// no navegador vira um PWA instalável; dentro do APK (Capacitor) não precisa
if ("serviceWorker" in navigator && !isNative && location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
