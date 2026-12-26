const $ = id => document.getElementById(id);
let internetAvailable = false;
let selectedType = "ai";

const searchDestinations = {
  web: q => "https://www.google.com/search?q=" + encodeURIComponent(q),
  images: q => "https://www.google.com/search?tbm=isch&q=" + encodeURIComponent(q),
  videos: q => "https://www.google.com/search?tbm=vid&q=" + encodeURIComponent(q),
  news: q => "https://www.google.com/search?tbm=nws&q=" + encodeURIComponent(q),
  maps: q => "https://yandex.ru/maps/?text=" + encodeURIComponent(q),
  ai: q => "https://www.google.com/search?udm=50&q=" + encodeURIComponent(q)
};

document.querySelectorAll(".search-type").forEach(button => {
  button.addEventListener("click", () => {
    selectedType = button.dataset.type;
    document.querySelectorAll(".search-type").forEach(item => {
      item.classList.toggle("active", item === button);
    });
    $("search-message").textContent = "Поиск с помощью искусственного интеллекта.";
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
    $("search-message").textContent = "Поиск с помощью искусственного интеллекта.";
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
  window.location.href = searchDestinations[selectedType](query);
});

checkInternet();
setInterval(checkInternet, 30000);
