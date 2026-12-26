from __future__ import annotations

import os
import sqlite3
from pathlib import Path
from typing import Any

APP_NAME = "LOCAL-HUB"
TEXT_EXTENSIONS = {
    ".txt", ".md", ".py", ".js", ".ts", ".html", ".css", ".json", ".xml",
    ".yaml", ".yml", ".ini", ".cfg", ".log", ".csv", ".bat", ".ps1", ".sql",
    ".rtf"
}
MAX_TEXT_BYTES = 8 * 1024 * 1024


def data_dir() -> Path:
    if os.name == "nt":
        base = Path(os.getenv("LOCALAPPDATA", Path.home() / "AppData/Local"))
    else:
        base = Path(os.getenv("XDG_DATA_HOME", Path.home() / ".local/share"))
    folder = base / APP_NAME
    folder.mkdir(parents=True, exist_ok=True)
    return folder


DB_PATH = data_dir() / "search-index.sqlite3"


def connect() -> sqlite3.Connection:
    db = sqlite3.connect(DB_PATH)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA journal_mode=WAL")
    db.executescript("""
        CREATE TABLE IF NOT EXISTS sources (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            path TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            added_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS files (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            source_id INTEGER NOT NULL,
            path TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            extension TEXT NOT NULL,
            size INTEGER NOT NULL DEFAULT 0,
            modified REAL NOT NULL DEFAULT 0,
            content TEXT NOT NULL DEFAULT '',
            FOREIGN KEY(source_id) REFERENCES sources(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_files_name ON files(name);
        CREATE INDEX IF NOT EXISTS idx_files_source ON files(source_id);
    """)
    return db


def list_sources() -> list[dict[str, Any]]:
    with connect() as db:
        return [dict(row) for row in db.execute(
            "SELECT s.id, s.path, s.name, COUNT(f.id) AS indexed_files "
            "FROM sources s LEFT JOIN files f ON f.source_id=s.id "
            "GROUP BY s.id ORDER BY s.id"
        )]


def add_source(raw_path: str) -> dict[str, Any]:
    path = Path(raw_path).expanduser().resolve()
    if not path.exists() or not path.is_dir():
        raise ValueError("Указанная папка не существует или недоступна.")
    with connect() as db:
        db.execute(
            "INSERT OR IGNORE INTO sources(path, name) VALUES (?, ?)",
            (str(path), path.name or str(path))
        )
        row = db.execute("SELECT id, path, name FROM sources WHERE path=?", (str(path),)).fetchone()
        return dict(row)


def remove_source(source_id: int) -> bool:
    with connect() as db:
        db.execute("PRAGMA foreign_keys=ON")
        cur = db.execute("DELETE FROM sources WHERE id=?", (source_id,))
        db.execute("DELETE FROM files WHERE source_id=?", (source_id,))
        return cur.rowcount > 0


def extract_text(path: Path) -> str:
    suffix = path.suffix.lower()
    try:
        if path.stat().st_size > MAX_TEXT_BYTES:
            return ""
        if suffix in TEXT_EXTENSIONS:
            return path.read_text(encoding="utf-8", errors="ignore")[:200_000]
        if suffix == ".pdf":
            try:
                from pypdf import PdfReader
                reader = PdfReader(str(path))
                return "\n".join((page.extract_text() or "") for page in reader.pages[:80])[:200_000]
            except Exception:
                return ""
        if suffix == ".docx":
            try:
                from docx import Document
                doc = Document(str(path))
                return "\n".join(p.text for p in doc.paragraphs)[:200_000]
            except Exception:
                return ""
    except (OSError, PermissionError, ValueError):
        return ""
    return ""


def rebuild_index() -> dict[str, int]:
    indexed = 0
    skipped = 0
    with connect() as db:
        sources = db.execute("SELECT id, path FROM sources").fetchall()
        for source in sources:
            root = Path(source["path"])
            if not root.is_dir():
                skipped += 1
                continue
            seen: set[str] = set()
            for current, dirs, filenames in os.walk(root, followlinks=False):
                dirs[:] = [d for d in dirs if d not in {"$RECYCLE.BIN", "System Volume Information", ".git", "__pycache__"}]
                for filename in filenames:
                    file_path = Path(current) / filename
                    try:
                        resolved = file_path.resolve()
                        if not resolved.is_file() or not os.access(resolved, os.R_OK):
                            skipped += 1
                            continue
                        stat = resolved.stat()
                        if stat.st_size > 100 * 1024 * 1024:
                            skipped += 1
                            continue
                        text = extract_text(resolved)
                        seen.add(str(resolved))
                        db.execute("""
                            INSERT INTO files(source_id, path, name, extension, size, modified, content)
                            VALUES (?, ?, ?, ?, ?, ?, ?)
                            ON CONFLICT(path) DO UPDATE SET
                              source_id=excluded.source_id, name=excluded.name,
                              extension=excluded.extension, size=excluded.size,
                              modified=excluded.modified, content=excluded.content
                        """, (source["id"], str(resolved), resolved.name,
                              resolved.suffix.lower(), stat.st_size, stat.st_mtime, text))
                        indexed += 1
                    except (OSError, PermissionError):
                        skipped += 1
            old = db.execute("SELECT path FROM files WHERE source_id=?", (source["id"],)).fetchall()
            stale = [row["path"] for row in old if row["path"] not in seen]
            if stale:
                db.executemany("DELETE FROM files WHERE path=?", [(p,) for p in stale])
    return {"indexed": indexed, "skipped": skipped}


def search(query: str, limit: int = 60) -> list[dict[str, Any]]:
    words = [word.strip() for word in query.split() if len(word.strip()) > 1]
    if not words:
        return []
    # Every word must occur either in the file name or in its extracted text.
    conditions = " AND ".join(["(lower(name) LIKE ? OR lower(content) LIKE ?)"] * len(words))
    params: list[Any] = []
    for word in words:
        pattern = f"%{word.lower()}%"
        params.extend([pattern, pattern])
    with connect() as db:
        rows = db.execute(
            f"SELECT id, name, path, extension, size, modified, content FROM files "
            f"WHERE {conditions} ORDER BY "
            f"CASE WHEN lower(name) LIKE ? THEN 0 ELSE 1 END, modified DESC LIMIT ?",
            (*params, f"%{query.lower()}%", limit)
        ).fetchall()
    results = []
    for row in rows:
        content = row["content"] or ""
        matched_at = -1
        for word in words:
            matched_at = content.lower().find(word.lower())
            if matched_at >= 0:
                break
        snippet = ""
        if matched_at >= 0:
            start = max(0, matched_at - 90)
            snippet = " ".join(content[start:matched_at + 180].split())
        elif content:
            snippet = " ".join(content[:180].split())
        results.append({
            "id": row["id"], "name": row["name"], "path": row["path"],
            "extension": row["extension"] or "файл", "size": row["size"],
            "modified": row["modified"], "snippet": snippet
        })
    return results


def get_file(file_id: int) -> Path | None:
    with connect() as db:
        row = db.execute("SELECT path FROM files WHERE id=?", (file_id,)).fetchone()
    if not row:
        return None
    path = Path(row["path"]).resolve()
    # Do not serve a file if it is no longer inside one of the configured roots.
    for source in list_sources():
        try:
            path.relative_to(Path(source["path"]).resolve())
            if path.is_file():
                return path
        except (ValueError, OSError):
            continue
    return None
