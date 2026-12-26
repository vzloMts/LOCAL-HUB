const $ = (id) => document.getElementById(id);

async function refreshStatus() {
  try {
    const response = await fetch("/api/status");
    if (!response.ok) throw new Error("Сервер недоступен");
    const data = await response.json();
    $("app-state").textContent = "Система работает";
    $("hub-status").textContent = "Работает";
    $("computer-name").textContent = data.computer || "Неизвестно";
    $("lm-status").textContent = data.lm_studio === "online" ? "Подключена" : "Не запущена";
    $("model-name").textContent = data.model || "LM Studio · локальный API";
    $("chat-connection").textContent = data.lm_studio === "online" ? "Нейросеть подключена" : "Ожидает LM Studio";
  } catch {
    $("app-state").textContent = "Нет связи с сервером";
    $("hub-status").textContent = "Нет связи";
    $("lm-status").textContent = "Неизвестно";
    $("chat-connection").textContent = "Сервер недоступен";
  }
}

function addMessage(role, text) {
  const item = document.createElement("div");
  item.className = `message ${role}`;
  const avatar = document.createElement("span");
  avatar.className = "avatar";
  avatar.textContent = role === "user" ? "Я" : "L";
  const content = document.createElement("div");
  const name = document.createElement("b");
  name.textContent = role === "user" ? "Вы" : "LOCAL-HUB";
  const paragraph = document.createElement("p");
  paragraph.textContent = text;
  content.append(name, paragraph);
  item.append(avatar, content);
  $("messages").append(item);
  $("messages").scrollTop = $("messages").scrollHeight;
}

$("chat-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const input = $("chat-input");
  const message = input.value.trim();
  if (!message) return;
  addMessage("user", message);
  input.value = "";
  $("send-button").disabled = true;
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({message})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || "Не удалось получить ответ.");
    addMessage("assistant", data.reply);
  } catch (error) {
    addMessage("assistant", error.message || "Произошла ошибка.");
  } finally {
    $("send-button").disabled = false;
    input.focus();
    refreshStatus();
  }
});

$("refresh").addEventListener("click", refreshStatus);
refreshStatus();
setInterval(refreshStatus, 10000);
