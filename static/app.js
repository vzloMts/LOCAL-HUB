const $ = id => document.getElementById(id);
const fmtSize = bytes => bytes < 1024 ? bytes + " Б" : bytes < 1048576 ? (bytes/1024).toFixed(1)+" КБ" : (bytes/1048576).toFixed(1)+" МБ";
const greetings = ["Привет! Что будем искать?","Что сегодня найдём?","Есть задача? Давай поищем.","С чего начнём поиск?","Что хочешь найти?","Добро пожаловать! Что ищем?"];
$("greeting").textContent = greetings[Math.floor(Math.random()*greetings.length)];

async function api(url, options={}) {
  const response = await fetch(url, {headers:{"Content-Type":"application/json"}, ...options});
  const data = await response.json().catch(()=>({}));
  if (!response.ok) throw new Error(data.detail || "Ошибка запроса.");
  return data;
}
function showEmpty(title, description) {
  $("results").innerHTML = "";
  const box = document.createElement("div"); box.className = "empty-state";
  const icon = document.createElement("span"); icon.className = "empty-icon"; icon.textContent = "⌕";
  const b = document.createElement("b"); b.textContent = title;
  const p = document.createElement("p"); p.textContent = description;
  box.append(icon,b,p); $("results").append(box);
}
function renderResults(items, query) {
  $("results").innerHTML = "";
  $("results-title").textContent = query ? "Результаты поиска" : "Готов к поиску";
  $("result-count").textContent = query ? items.length + " найдено" : "";
  if (!query) return showEmpty("Попробуй что-нибудь найти", "Результаты появятся здесь.");
  if (!items.length) return showEmpty("Ничего не найдено", "Попробуй изменить запрос.");
  for (const item of items) {
    const card = document.createElement("article"); card.className = "result";
    const main = document.createElement("div"); main.className = "result-main";
    const name = document.createElement("div"); name.className = "result-name"; name.textContent = item.name;
    const path = document.createElement("div"); path.className = "result-path"; path.textContent = item.path;
    const meta = document.createElement("div"); meta.className = "meta"; meta.textContent = (item.extension || "файл") + " · " + fmtSize(item.size);
    main.append(name,path,meta);
    if (item.snippet) { const snippet = document.createElement("div"); snippet.className="snippet"; snippet.textContent=item.snippet; main.append(snippet); }
    const link = document.createElement("a"); link.className="open-link"; link.href="/api/files/"+item.id+"/open"; link.textContent="Открыть файл";
    card.append(main,link); $("results").append(card);
  }
}
$("search-form").addEventListener("submit", async event => {
  event.preventDefault();
  const q = $("query").value.trim();
  if (!q) return;
  $("results-title").textContent = "Ищем…"; $("result-count").textContent = "";
  try { const data = await api("/api/search?q="+encodeURIComponent(q)); renderResults(data.results,q); }
  catch(error) { showEmpty("Ошибка поиска",error.message); }
});
async function updateNetworkStatus() {
  const badge=$("network-status");
  try {
    const data=await api("/api/status");
    badge.className="network-status "+(data.local_network?"online":"offline");
    badge.querySelector("span").textContent=data.local_network?"Локальная сеть доступна":"Нет подключения к локальной сети";
  } catch {
    badge.className="network-status offline";
    badge.querySelector("span").textContent="Нет подключения к серверу";
  }
}
updateNetworkStatus();
setInterval(updateNetworkStatus,10000);
