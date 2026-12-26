const $ = id => document.getElementById(id);
const MYAI_URL = "http://192.168.1.44:8010";
const settingsDialog = $("settings-dialog");
const validThemes = ["midnight", "purple", "graphite", "neon", "cosmos", "aetheria"];
const validAccents = ["blue", "purple", "cyan", "green", "orange", "pink"];

function readSettings() {
  try {
    return JSON.parse(localStorage.getItem("nexus-settings") || "{}");
  } catch {
    return {};
  }
}

function saveSettings(settings) {
  try {
    localStorage.setItem("nexus-settings", JSON.stringify(settings));
  } catch {
    // The page still works if browser storage is unavailable.
  }
}

function applySettings(settings) {
  const theme = validThemes.includes(settings.theme) ? settings.theme : "midnight";
  const accent = validAccents.includes(settings.accent) ? settings.accent : "blue";
  const glow = settings.glow !== false;
  const neonPosition = settings.neonPosition === "around" ? "around" : "top";

  document.body.dataset.theme = theme;
  document.body.dataset.neonPosition = neonPosition;
  $("neon-position-section").hidden = theme !== "neon";

  document.querySelectorAll("[data-neon-position]").forEach(button => {
    const selected = button.dataset.neonPosition === neonPosition;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  document.body.dataset.accent = accent;
  document.body.classList.toggle("no-glow", !glow);
  $("glow-toggle").checked = glow;

  document.querySelectorAll("[data-theme-choice]").forEach(button => {
    const selected = button.dataset.themeChoice === theme;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });

  document.querySelectorAll("[data-accent]").forEach(button => {
    const selected = button.dataset.accent === accent;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
}

let currentSettings = { theme: "midnight", accent: "blue", glow: true, ...readSettings() };
applySettings(currentSettings);

$("open-settings").addEventListener("click", () => settingsDialog.showModal());
$("close-settings").addEventListener("click", () => settingsDialog.close());

settingsDialog.addEventListener("click", event => {
  if (event.target === settingsDialog) settingsDialog.close();
});

document.addEventListener("keydown", event => {
  if ((event.ctrlKey || event.metaKey) && event.key === ",") {
    event.preventDefault();
    if (!settingsDialog.open) settingsDialog.showModal();
  }
});

document.querySelectorAll("[data-theme-choice]").forEach(button => {
  button.addEventListener("click", () => {
    currentSettings.theme = button.dataset.themeChoice;
    applySettings(currentSettings);
    saveSettings(currentSettings);
  });
});

document.querySelectorAll("[data-neon-position]").forEach(button => {
  button.addEventListener("click", () => {
    currentSettings.neonPosition = button.dataset.neonPosition;
    applySettings(currentSettings);
    saveSettings(currentSettings);
  });
});

document.querySelectorAll("[data-accent]").forEach(button => {
  button.addEventListener("click", () => {
    currentSettings.accent = button.dataset.accent;
    applySettings(currentSettings);
    saveSettings(currentSettings);
  });
});

$("glow-toggle").addEventListener("change", event => {
  currentSettings.glow = event.target.checked;
  applySettings(currentSettings);
  saveSettings(currentSettings);
});

$("reset-settings").addEventListener("click", () => {
  currentSettings = { theme: "midnight", accent: "blue", glow: true, neonPosition: "top" };
  applySettings(currentSettings);
  saveSettings(currentSettings);
});

function updateClock() {
  const now = new Date();
  $("clock-time").textContent = now.toLocaleTimeString("ru-RU");
  $("clock-date").textContent = now.toLocaleDateString("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}
updateClock();
setInterval(updateClock, 1000);

document.querySelectorAll(".search-type").forEach(button => {
  button.addEventListener("click", () => {
    window.location.assign(MYAI_URL);
  });
});

async function checkInternet() {
  const badge = $("network-status");
  badge.className = "network-status checking";
  badge.querySelector("span").textContent = "Проверяем интернет…";
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    await fetch("https://www.google.com/generate_204", {
      mode: "no-cors",
      cache: "no-store",
      signal: controller.signal
    });
    clearTimeout(timeout);
    badge.className = "network-status online";
    badge.querySelector("span").textContent = "Интернет подключён";
  } catch {
    badge.className = "network-status offline";
    badge.querySelector("span").textContent = "Нет подключения к интернету";
  }
}

$("search-form").addEventListener("submit", event => {
  event.preventDefault();
  window.location.assign(MYAI_URL);
});

checkInternet();
setInterval(checkInternet, 30000);
