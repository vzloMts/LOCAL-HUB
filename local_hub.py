from pathlib import Path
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
from pydantic import BaseModel

# PyInstaller распаковывает ресурсы one-file EXE во временную папку _MEIPASS.
BASE_DIR = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))
STATIC_DIR = BASE_DIR / "static"
LM_STUDIO_URL = os.getenv("LM_STUDIO_URL", "http://127.0.0.1:1234")

app = FastAPI(title="LOCAL-HUB", version="0.1.0")
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


class ChatRequest(BaseModel):
    message: str


@app.get("/")
def home():
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/health")
def health():
    return {"ok": True, "app": "LOCAL-HUB", "version": "0.1.0"}


@app.get("/api/status")
def status():
    lm_status = "offline"
    model_name = None
    try:
        req = urllib.request.Request(f"{LM_STUDIO_URL}/v1/models")
        with urllib.request.urlopen(req, timeout=1.5) as response:
            data = json.loads(response.read().decode("utf-8"))
            models = data.get("data", [])
            lm_status = "online"
            if models:
                model_name = models[0].get("id")
    except (OSError, urllib.error.URLError, TimeoutError, ValueError):
        pass

    return {
        "app": "online",
        "computer": socket.gethostname(),
        "lm_studio": lm_status,
        "model": model_name,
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
        webbrowser.open("http://127.0.0.1:8000")

    threading.Thread(target=open_browser, daemon=True).start()
    uvicorn.run(app, host="127.0.0.1", port=8000)
