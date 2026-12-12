// Leitura e gravação dos dados (mesmo formato do Container.json da versão desktop).
import { STORAGE_KEY } from "./settings.js";
import { DEFAULT_THEME } from "./themes.js";

function defaultData() {
  return {
    active_theme: DEFAULT_THEME,
    tasks: [],
    history: [],
    diary: {},
    daily_templates: [],
  };
}

function sameKind(a, b) {
  if (Array.isArray(b)) return Array.isArray(a);
  return typeof a === typeof b && a !== null && !Array.isArray(a);
}

export function normalizeData(loaded) {
  const data = defaultData();
  if (loaded && typeof loaded === "object" && !Array.isArray(loaded)) Object.assign(data, loaded);
  const defaults = defaultData();
  for (const [key, val] of Object.entries(defaults)) {
    if (!sameKind(data[key], val)) data[key] = val;
  }
  data.tasks = data.tasks.filter((t) => t && typeof t === "object");
  for (const task of data.tasks) {
    if (!("category" in task)) task.category = "";
  }
  return data;
}

export function loadData() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    /* armazenamento bloqueado: começa vazio */
  }
  if (!raw) return normalizeData(null);
  try {
    return normalizeData(JSON.parse(raw));
  } catch {
    return normalizeData(null);
  }
}

export function saveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
