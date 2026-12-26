const $ = id => document.getElementById(id);
let internetAvailable = false;
let selectedType = "ai";

const MYAI_URL = "http://127.0.0.1:8010";

document.querySelectorAll(".search-type").forEach(button => {
  button.addEventListener("click", () => {
    selectedType = button.dataset.type;
    document.querySelectorAll(".search-type").forEach(item => {
      item.classList.toggle("active", item === button);
    });

    if (selectedType === "ai") {
      window.location.assign(MYAI_URL);
      return;
    }

    $("search-message").textContent = "Выбран режим поиска.";
    $("query").focus();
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
    internetAvailable = true;
    badge.className = "network-status online";
    badge.querySelector("span").textContent = "Интернет подключён";
    $("search-message").textContent = "Нажми «ИИ», чтобы открыть MyAI.";
  } catch {
    internetAvailable = false;
    badge.className = "network-status offline";
    badge.querySelector("span").textContent = "Нет подключения к интернету";
    $("search-message").textContent = "Интернет недоступен. MyAI работает локально.";
  }
}

$("search-form").addEventListener("submit", event => {
  event.preventDefault();
  window.location.assign(MYAI_URL);
});

checkInternet();
setInterval(checkInternet, 30000);
