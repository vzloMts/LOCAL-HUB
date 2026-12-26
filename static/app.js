const $ = id => document.getElementById(id);
let internetAvailable = false;

const MYAI_URL = "http://192.168.1.44:8010";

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
    internetAvailable = true;
    badge.className = "network-status online";
    badge.querySelector("span").textContent = "Интернет подключён";
  } catch {
    internetAvailable = false;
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
