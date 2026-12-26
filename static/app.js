const $ = id => document.getElementById(id);
const fmtSize = bytes => bytes < 1024 ? bytes + " Б" : bytes < 1048576 ? (bytes/1024).toFixed(1)+" КБ" : (bytes/1048576).toFixed(1)+" МБ";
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
  if (!query) return showEmpty("Введи запрос", "Результаты из подключённых папок появятся здесь.");
  if (!items.length) return showEmpty("Ничего не найдено", "Попробуй изменить запрос или обновить индекс.");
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
async function loadSources() {
  try {
    const data = await api("/api/sources"); $("sources").innerHTML = "";
    if (!data.sources.length) { const p=document.createElement("p");p.className="muted";p.textContent="Папки ещё не подключены."; $("sources").append(p); return; }
    for (const source of data.sources) {
      const row=document.createElement("div");row.className="source";
      const info=document.createElement("div");const b=document.createElement("b");b.textContent=source.name;
      const small=document.createElement("small");small.textContent=source.path+" · файлов в индексе: "+source.indexed_files;
      info.append(b,small);
      const del=document.createElement("button");del.className="remove";del.textContent="Отключить";
      del.addEventListener("click",async()=>{if(!confirm("Отключить папку и удалить её файлы из индекса?"))return;try{await api("/api/sources/"+source.id,{method:"DELETE"});await loadSources();}catch(e){alert(e.message);}});
      row.append(info,del);$("sources").append(row);
    }
  } catch(error) { $("sources").textContent=error.message; }
}
$("add-source").addEventListener("click",async()=>{
  const path=$("source-path").value.trim();if(!path)return;
  try{await api("/api/sources",{method:"POST",body:JSON.stringify({path})});$("source-path").value="";await loadSources();}
  catch(error){alert(error.message);}
});
$("source-path").addEventListener("keydown",e=>{if(e.key==="Enter")$("add-source").click();});
$("refresh-sources").addEventListener("click",loadSources);
$("rebuild").addEventListener("click",async()=>{
  const button=$("rebuild");button.disabled=true;button.textContent="Идёт индексация…";$("index-state").textContent="Сканирование папок…";
  try{const data=await api("/api/index/rebuild",{method:"POST"});$("index-state").textContent="Готово: обработано "+data.indexed+" файлов, пропущено "+data.skipped+".";await loadSources();}
  catch(error){$("index-state").textContent=error.message;}
  finally{button.disabled=false;button.textContent="Обновить индекс";}
});
loadSources();
