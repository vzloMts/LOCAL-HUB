const $ = id => document.getElementById(id);
let internetAvailable = false;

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
    internetAvailable = true;
    badge.className = "network-status online";
    badge.querySelector("span").textContent = "Интернет подключён";
    $("search-message").textContent = "Поиск выполняется через Google.";
  } catch {
    internetAvailable = false;
    badge.className = "network-status offline";
    badge.querySelector("span").textContent = "Нет подключения к интернету";
    $("search-message").textContent = "Нет подключения к интернету. Проверь соединение и попробуй снова.";
  }
}

$("search-form").addEventListener("submit", async event => {
  event.preventDefault();
  const query = $("query").value.trim();
  if (!query) {
    $("search-message").textContent = "Сначала введи поисковый запрос.";
    return;
  }
  const button = $("search-form").querySelector("button");
  button.disabled = true;
  button.textContent = "Проверяем…";
  await checkInternet();
  button.disabled = false;
  button.textContent = "Найти";
  if (!internetAvailable) return;
  window.location.href = "https://www.google.com/search?q=" + encodeURIComponent(query);
});

checkInternet();
setInterval(checkInternet, 30000);
