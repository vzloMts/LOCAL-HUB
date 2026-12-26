from pathlib import Path
import ipaddress
import json
import os
import socket
import sys
import urllib.error
import urllib.request
import webbrowser

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from search_engine import add_source, get_file, list_sources, rebuild_index, remove_source, search

# PyInstaller распаковывает ресурсы one-file EXE во временную папку _MEIPASS.
BASE_DIR = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))
STATIC_DIR = BASE_DIR / "static"
LM_STUDIO_URL = os.getenv("LM_STUDIO_URL", "http://127.0.0.1:1234")

app = FastAPI(title="LOCAL-HUB", version="0.1.0")
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


class ChatRequest(BaseModel):
    message: str


class SourceRequest(BaseModel):
    path: str = Field(min_length=3, max_length=1000)


@app.get("/")
def home():
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/search")
def search_page():
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/sources")
def sources():
    return {"sources": list_sources()}


@app.post("/api/sources")
def create_source(body: SourceRequest):
    try:
        source = add_source(body.path)
        return {"source": source}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.delete("/api/sources/{source_id}")
def delete_source(source_id: int):
    if not remove_source(source_id):
        raise HTTPException(status_code=404, detail="Папка не найдена.")
    return {"ok": True}


@app.post("/api/index/rebuild")
def index_rebuild():
    try:
        return rebuild_index()
    except Exception:
        raise HTTPException(status_code=500, detail="Не удалось обновить индекс.")


@app.get("/api/search")
def search_files(q: str = "", limit: int = 60):
    query = q.strip()
    if len(query) > 200:
        raise HTTPException(status_code=400, detail="Слишком длинный запрос.")
    return {"results": search(query, max(1, min(limit, 100)))}


@app.get("/api/files/{file_id}/open")
def open_indexed_file(file_id: int):
    path = get_file(file_id)
    if path is None:
        raise HTTPException(status_code=404, detail="Файл больше недоступен.")
    return FileResponse(path, filename=path.name)


def has_local_network():
    """Проверяет, есть ли у компьютера активный IPv4-адрес частной сети."""
    try:
        addresses = socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET)
        for address in addresses:
            ip = ipaddress.ip_address(address[4][0])
            if ip.is_private and not ip.is_loopback and not ip.is_link_local:
                return True
    except (OSError, ValueError):
        pass
    return False


@app.get("/api/health")
def health():
    return {"ok": True, "app": "LOCAL-HUB", "version": "0.1.0"}


@app.get("/api/status")
def status():
    return {
        "app": "online",
        "computer": socket.gethostname(),
        "local_network": has_local_network(),
    }


@app.post("/api/chat")
def chat(body: ChatRequest):
    message = body.message.strip()
    if not message:
        raise HTTPException(status_code=400, detail="Введите сообщение.")

    payload = json.dumps({
        "model": "local-model",
        "messages": [{"role": "user", "content": message}],
        "temperature": 0.7,
        "stream": False,
    }).encode("utf-8")
    req = urllib.request.Request(
        f"{LM_STUDIO_URL}/v1/chat/completions",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=120) as response:
            result = json.loads(response.read().decode("utf-8"))
        answer = result["choices"][0]["message"]["content"]
        return {"reply": answer}
    except urllib.error.HTTPError as exc:
        if exc.code == 401:
            detail = "LM Studio отклонила запрос. Проверь настройки API."
        else:
            detail = f"LM Studio вернула ошибку HTTP {exc.code}."
        raise HTTPException(status_code=502, detail=detail)
    except (OSError, urllib.error.URLError, TimeoutError):
        raise HTTPException(
            status_code=503,
            detail="Не удалось подключиться к LM Studio. Запусти её и загрузи модель."
        )
    except (KeyError, IndexError, ValueError):
        raise HTTPException(status_code=502, detail="LM Studio вернула неожиданный ответ.")


if __name__ == "__main__":
    import threading
    import time
    import uvicorn

    def open_browser():
        time.sleep(1.2)
        webbrowser.open("http://127.0.0.1:8080")

    threading.Thread(target=open_browser, daemon=True).start()
    uvicorn.run(app, host="0.0.0.0", port=8080)
