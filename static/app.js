const $ = id => document.getElementById(id);
let internetAvailable = false;
let selectedType = "ai";

const searchDestinations = {
  web: q => "https://www.google.com/search?q=" + encodeURIComponent(q),
  images: q => "https://www.google.com/search?tbm=isch&q=" + encodeURIComponent(q),
  videos: q => "https://www.google.com/search?tbm=vid&q=" + encodeURIComponent(q),
  news: q => "https://www.google.com/search?tbm=nws&q=" + encodeURIComponent(q),
  maps: q => "https://yandex.ru/maps/?text=" + encodeURIComponent(q),
  ai: () => "http://192.168.1.44:8010"
};

document.querySelectorAll(".search-type").forEach(button => {
  button.addEventListener("click", () => {
    selectedType = button.dataset.type;
    document.querySelectorAll(".search-type").forEach(item => {
      item.classList.toggle("active", item === button);
    });
    $("search-message").textContent = "Открытие локального ИИ MyAI.";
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
    $("search-message").textContent = "Открытие локального ИИ MyAI.";
  } catch {
    internetAvailable = false;
    badge.className = "network-status offline";
    badge.querySelector("span").textContent = "Нет подключения к интернету";
    $("search-message").textContent = "Интернет недоступен. Локальный MyAI всё равно можно открыть.";
  }
}

$("search-form").addEventListener("submit", event => {
  event.preventDefault();
  window.location.assign(searchDestinations.ai());
});

checkInternet();
setInterval(checkInternet, 30000);
