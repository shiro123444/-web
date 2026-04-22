from __future__ import annotations

import json
import math
import os
import sqlite3
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import httpx
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent
RUNTIME_DIR = BASE_DIR / ".runtime"
RUNTIME_DIR.mkdir(parents=True, exist_ok=True)
DB_PATH = Path(os.getenv("PARTY_DOCS_DB_PATH", str(RUNTIME_DIR / "documents.db")))
EMBED_BASE_URL = os.getenv("PARTY_DOCS_EMBED_BASE_URL", "").rstrip("/")
EMBED_MODEL = os.getenv("PARTY_DOCS_EMBED_MODEL", "").strip()
EMBED_API_KEY = os.getenv("PARTY_DOCS_EMBED_API_KEY", "").strip()
EMBED_TIMEOUT_SEC = float(os.getenv("PARTY_DOCS_EMBED_TIMEOUT_SEC", "20"))

app = FastAPI(title="party-docs", version="0.1.0")


class IngestRequest(BaseModel):
    document_id: str
    file_path: str
    metadata: dict[str, Any] | None = None


class QueryRequest(BaseModel):
    query: str
    limit: int = Field(default=5, ge=1, le=20)
    uploaded_by: str | None = None


class DeleteResponse(BaseModel):
    ok: bool
    document_id: str


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def init_db() -> None:
    conn = get_conn()
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS document_chunks (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              document_id TEXT NOT NULL,
              chunk_index INTEGER NOT NULL,
              content TEXT NOT NULL,
              file_type TEXT NOT NULL,
              location TEXT,
              heading TEXT,
              metadata_json TEXT,
              embedding_json TEXT,
              embedding_model TEXT,
              created_at INTEGER NOT NULL
            );

            CREATE VIRTUAL TABLE IF NOT EXISTS document_chunks_fts
            USING fts5(
              content,
              heading,
              location,
              document_id UNINDEXED,
              file_type UNINDEXED
            );
            """
        )

        existing_columns = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(document_chunks)").fetchall()
        }
        if "embedding_json" not in existing_columns:
            conn.execute("ALTER TABLE document_chunks ADD COLUMN embedding_json TEXT")
        if "embedding_model" not in existing_columns:
            conn.execute("ALTER TABLE document_chunks ADD COLUMN embedding_model TEXT")
        conn.commit()
    finally:
        conn.close()


@dataclass
class ParsedChunk:
    content: str
    location: str | None
    heading: str | None = None


def normalize_text(value: str) -> str:
    return " ".join((value or "").split()).strip()


def is_embedding_enabled() -> bool:
    return bool(EMBED_BASE_URL and EMBED_MODEL and EMBED_API_KEY)


class EmbeddingClient:
    def __init__(self) -> None:
        self.base_url = EMBED_BASE_URL
        self.model = EMBED_MODEL
        self.api_key = EMBED_API_KEY
        self.timeout = EMBED_TIMEOUT_SEC

    async def embed_texts(self, texts: list[str], input_type: str = "passage") -> list[list[float]]:
        if not texts:
            return []
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            response = await client.post(
                f"{self.base_url}/embeddings",
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": self.model,
                    "input": texts,
                    "input_type": input_type,
                    "encoding_format": "float",
                },
            )
            response.raise_for_status()
            data = response.json()
        return [item["embedding"] for item in data.get("data", [])]

    async def embed_query(self, text: str) -> list[float]:
        embeddings = await self.embed_texts([text], input_type="query")
        return embeddings[0] if embeddings else []


def cosine_similarity(left: list[float], right: list[float]) -> float:
    if not left or not right:
        return 0.0
    size = min(len(left), len(right))
    dot = sum(left[i] * right[i] for i in range(size))
    left_norm = math.sqrt(sum(left[i] * left[i] for i in range(size)))
    right_norm = math.sqrt(sum(right[i] * right[i] for i in range(size)))
    if left_norm <= 0 or right_norm <= 0:
        return 0.0
    return dot / (left_norm * right_norm)


def chunk_paragraphs(
    paragraphs: list[str],
    *,
    max_chars: int = 900,
    overlap_chars: int = 120,
    location: str | None = None,
    heading: str | None = None,
) -> list[ParsedChunk]:
    chunks: list[ParsedChunk] = []
    buffer = ""
    for paragraph in paragraphs:
        text = normalize_text(paragraph)
        if not text:
            continue
        candidate = f"{buffer}\n\n{text}".strip() if buffer else text
        if len(candidate) <= max_chars:
            buffer = candidate
            continue
        if buffer:
            chunks.append(ParsedChunk(content=buffer, location=location, heading=heading))
            buffer = buffer[-overlap_chars:].strip()
            buffer = f"{buffer}\n\n{text}".strip() if buffer else text
        else:
            chunks.append(ParsedChunk(content=text[:max_chars], location=location, heading=heading))
            buffer = text[max_chars - overlap_chars :].strip()
    if buffer:
        chunks.append(ParsedChunk(content=buffer, location=location, heading=heading))
    return chunks


def extract_pdf_chunks(file_path: Path) -> list[ParsedChunk]:
    from pypdf import PdfReader

    reader = PdfReader(str(file_path))
    chunks: list[ParsedChunk] = []
    for index, page in enumerate(reader.pages, start=1):
        text = normalize_text(page.extract_text() or "")
        if not text:
            continue
        paragraphs = [part for part in text.split("\n") if normalize_text(part)]
        chunks.extend(chunk_paragraphs(paragraphs, location=f"第 {index} 页"))
    return chunks


def extract_docx_chunks(file_path: Path) -> list[ParsedChunk]:
    from docx import Document

    document = Document(str(file_path))
    chunks: list[ParsedChunk] = []
    current_heading: str | None = None
    paragraphs: list[str] = []

    def flush() -> None:
        nonlocal paragraphs
        if not paragraphs:
            return
        chunks.extend(
            chunk_paragraphs(
                paragraphs,
                location=current_heading or "文档正文",
                heading=current_heading,
            )
        )
        paragraphs = []

    for paragraph in document.paragraphs:
        text = normalize_text(paragraph.text)
        if not text:
            continue
        style_name = normalize_text(getattr(paragraph.style, "name", ""))
        if style_name.lower().startswith("heading"):
            flush()
            current_heading = text
            continue
        paragraphs.append(text)

    flush()

    for table_index, table in enumerate(document.tables, start=1):
        rows = []
        for row in table.rows:
            cells = [normalize_text(cell.text) for cell in row.cells]
            cells = [cell for cell in cells if cell]
            if cells:
                rows.append(" | ".join(cells))
        if rows:
            chunks.append(
                ParsedChunk(
                    content="\n".join(rows),
                    location=f"表格 {table_index}",
                    heading=current_heading,
                )
            )
    return chunks


def extract_pptx_chunks(file_path: Path) -> list[ParsedChunk]:
    try:
        from pptx import Presentation
    except Exception:
        return []

    presentation = Presentation(str(file_path))
    chunks: list[ParsedChunk] = []
    for index, slide in enumerate(presentation.slides, start=1):
        texts = []
        for shape in slide.shapes:
            if hasattr(shape, "text"):
                text = normalize_text(getattr(shape, "text", ""))
                if text:
                    texts.append(text)
        notes_text = ""
        try:
            notes_frame = slide.notes_slide.notes_text_frame
            notes_text = normalize_text(notes_frame.text or "")
        except Exception:
            notes_text = ""
        if notes_text:
            texts.append(f"备注：{notes_text}")
        if texts:
            chunks.extend(chunk_paragraphs(texts, location=f"第 {index} 页幻灯片"))
    return chunks


def extract_xlsx_chunks(file_path: Path) -> list[ParsedChunk]:
    try:
        from openpyxl import load_workbook
    except Exception:
        return []

    workbook = load_workbook(str(file_path), data_only=True)
    chunks: list[ParsedChunk] = []
    for sheet in workbook.worksheets:
        rows = []
        for row in sheet.iter_rows(values_only=True):
            values = [normalize_text("" if value is None else str(value)) for value in row]
            values = [value for value in values if value]
            if values:
                rows.append(" | ".join(values))
        if rows:
            chunks.extend(
                chunk_paragraphs(rows, location=f"工作表：{sheet.title}", heading=sheet.title)
            )
    return chunks


def extract_text_chunks(file_path: Path) -> list[ParsedChunk]:
    text = file_path.read_text(encoding="utf-8", errors="ignore")
    paragraphs = [part for part in text.splitlines() if normalize_text(part)]
    return chunk_paragraphs(paragraphs, location="文本")


def extract_chunks(file_path: Path) -> tuple[list[ParsedChunk], str]:
    suffix = file_path.suffix.lower()
    if suffix == ".pdf":
        return extract_pdf_chunks(file_path), "pypdf"
    if suffix == ".docx":
        return extract_docx_chunks(file_path), "python-docx"
    if suffix == ".pptx":
        chunks = extract_pptx_chunks(file_path)
        return chunks, "python-pptx" if chunks else "python-pptx-unavailable"
    if suffix == ".xlsx":
        chunks = extract_xlsx_chunks(file_path)
        return chunks, "openpyxl" if chunks else "openpyxl-unavailable"
    if suffix in {".txt", ".md"}:
        return extract_text_chunks(file_path), "text"
    return [], "unsupported"


def build_query_fragments(query: str) -> list[str]:
    raw = normalize_text(query)
    if not raw:
        return []
    fragments = [raw]
    fragments.extend([part for part in raw.split(" ") if normalize_text(part)])
    if len(raw) >= 12:
        fragments.append(raw[:12])
    if len(raw) >= 6:
        fragments.append(raw[:6])
    unique: list[str] = []
    for item in fragments:
        if item and item not in unique:
            unique.append(item)
    return unique


def score_result(query: str, content: str, heading: str | None, location: str | None) -> float:
    normalized_query = normalize_text(query)
    fragments = build_query_fragments(query)
    haystack = normalize_text(" ".join([heading or "", location or "", content]))
    if not normalized_query or not haystack:
        return 0.0
    score = 0.0
    if normalized_query in haystack:
        score += 1.0
    for fragment in fragments:
        if fragment and fragment in haystack:
            score += 0.45
    if heading and normalized_query in normalize_text(heading):
        score += 0.25
    elif heading:
        normalized_heading = normalize_text(heading)
        for fragment in fragments:
            if fragment and fragment in normalized_heading:
                score += 0.12
    query_chars = set(normalized_query)
    content_chars = set(haystack)
    if query_chars and content_chars:
        score += len(query_chars & content_chars) / len(query_chars | content_chars)
    return score


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "ok": True,
        "db_path": str(DB_PATH),
        "embedding": {
            "enabled": is_embedding_enabled(),
            "model": EMBED_MODEL or None,
            "base_url": EMBED_BASE_URL or None,
        },
    }


@app.post("/ingest")
def ingest(payload: IngestRequest) -> dict[str, Any]:
    file_path = Path(payload.file_path)
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="file not found")

    chunks, extraction_method = extract_chunks(file_path)
    if not chunks:
        return {
            "document_id": payload.document_id,
            "chunks_created": 0,
            "status": "no_chunks",
            "extraction_method": extraction_method,
        }

    metadata = payload.metadata or {}
    metadata["extraction_method"] = extraction_method
    metadata_json = json.dumps(metadata, ensure_ascii=False)
    title = normalize_text(str(metadata.get("title", file_path.stem)))
    uploaded_by = normalize_text(str(metadata.get("uploaded_by", "")))
    file_type = normalize_text(str(metadata.get("file_type", file_path.suffix.lstrip("."))))

    embeddings: list[list[float] | None] = [None] * len(chunks)
    if is_embedding_enabled():
        try:
            embedder = EmbeddingClient()
            embeddings = awaitable_to_sync(embedder.embed_texts([chunk.content for chunk in chunks]))
        except Exception:
            embeddings = [None] * len(chunks)

    conn = get_conn()
    try:
        conn.execute("DELETE FROM document_chunks WHERE document_id = ?", (payload.document_id,))
        conn.execute("DELETE FROM document_chunks_fts WHERE document_id = ?", (payload.document_id,))

        for index, chunk in enumerate(chunks):
            embedding = embeddings[index] if index < len(embeddings) else None
            cursor = conn.execute(
                """
                INSERT INTO document_chunks (
                  document_id, chunk_index, content, file_type, location, heading, metadata_json,
                  embedding_json, embedding_model, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    payload.document_id,
                    index,
                    chunk.content,
                    file_type,
                    chunk.location,
                    chunk.heading,
                    metadata_json,
                    json.dumps(embedding) if embedding else None,
                    EMBED_MODEL if embedding else None,
                    int(time.time()),
                ),
            )
            row_id = cursor.lastrowid
            conn.execute(
                """
                INSERT INTO document_chunks_fts(rowid, content, heading, location, document_id, file_type)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    row_id,
                    f"{title}\n\n{chunk.content}",
                    chunk.heading or "",
                    chunk.location or "",
                    payload.document_id,
                    file_type,
                ),
            )
        conn.commit()
    finally:
        conn.close()

    return {
        "document_id": payload.document_id,
        "chunks_created": len(chunks),
        "status": "completed",
        "extraction_method": extraction_method,
        "uploaded_by": uploaded_by,
        "embedding_enabled": is_embedding_enabled(),
    }


@app.post("/query")
def query(payload: QueryRequest) -> list[dict[str, Any]]:
    fragments = build_query_fragments(payload.query)
    conn = get_conn()
    try:
        results_by_key: dict[tuple[str, str], dict[str, Any]] = {}
        dense_scores: dict[tuple[str, str], float] = {}

        if is_embedding_enabled():
            try:
                embedder = EmbeddingClient()
                query_embedding = awaitable_to_sync(embedder.embed_query(payload.query))
                rows = conn.execute(
                    """
                    SELECT document_id, content, location, heading, metadata_json, file_type, embedding_json
                    FROM document_chunks
                    WHERE embedding_json IS NOT NULL
                    """
                ).fetchall()
                for row in rows:
                    metadata = json.loads(row["metadata_json"] or "{}")
                    if payload.uploaded_by and metadata.get("uploaded_by") != payload.uploaded_by:
                        continue
                    embedding = json.loads(row["embedding_json"] or "null")
                    if not embedding:
                        continue
                    key = (row["document_id"], row["location"] or "")
                    dense_scores[key] = cosine_similarity(query_embedding, embedding)
            except Exception:
                dense_scores = {}

        if fragments:
            for fragment in fragments:
                rows = conn.execute(
                    """
                    SELECT c.document_id, c.content, c.location, c.heading, c.metadata_json, c.file_type,
                           bm25(document_chunks_fts) AS rank
                    FROM document_chunks_fts
                    JOIN document_chunks c ON c.id = document_chunks_fts.rowid
                    WHERE document_chunks_fts MATCH ?
                    LIMIT ?
                    """,
                    (fragment, payload.limit * 4),
                ).fetchall()
                for row in rows:
                    metadata = json.loads(row["metadata_json"] or "{}")
                    if payload.uploaded_by and metadata.get("uploaded_by") != payload.uploaded_by:
                        continue
                    title = metadata.get("title") or row["document_id"]
                    key = (row["document_id"], row["location"] or "")
                    score = score_result(payload.query, row["content"], row["heading"], row["location"])
                    score += max(0.0, 1.0 / (1.0 + abs(float(row["rank"]))))
                    score += max(0.0, dense_scores.get(key, 0.0)) * 0.85
                    best = results_by_key.get(key)
                    if not best or score > best["score"]:
                        results_by_key[key] = {
                            "document_id": row["document_id"],
                            "document_title": title,
                            "content": row["content"][:800],
                            "location": row["location"],
                            "heading": row["heading"],
                            "file_type": row["file_type"],
                            "score": round(score, 4),
                        }

        if not results_by_key:
            for fragment in fragments or [normalize_text(payload.query)]:
                if not fragment:
                    continue
                pattern = f"%{fragment}%"
                rows = conn.execute(
                    """
                    SELECT document_id, content, location, heading, metadata_json, file_type
                    FROM document_chunks
                    WHERE content LIKE ? OR heading LIKE ? OR location LIKE ?
                    LIMIT ?
                    """,
                    (pattern, pattern, pattern, payload.limit * 4),
                ).fetchall()
                for row in rows:
                    metadata = json.loads(row["metadata_json"] or "{}")
                    if payload.uploaded_by and metadata.get("uploaded_by") != payload.uploaded_by:
                        continue
                    title = metadata.get("title") or row["document_id"]
                    key = (row["document_id"], row["location"] or "")
                    score = round(
                        score_result(payload.query, row["content"], row["heading"], row["location"]),
                        4,
                    )
                    score += round(max(0.0, dense_scores.get(key, 0.0)) * 0.85, 4)
                    best = results_by_key.get(key)
                    if not best or score > best["score"]:
                        results_by_key[key] = {
                            "document_id": row["document_id"],
                            "document_title": title,
                            "content": row["content"][:800],
                            "location": row["location"],
                            "heading": row["heading"],
                            "file_type": row["file_type"],
                            "score": score,
                        }

        results = sorted(results_by_key.values(), key=lambda item: item["score"], reverse=True)
        return results[: payload.limit]
    finally:
        conn.close()


@app.delete("/documents/{document_id}", response_model=DeleteResponse)
def delete_document(document_id: str) -> DeleteResponse:
    conn = get_conn()
    try:
        conn.execute("DELETE FROM document_chunks WHERE document_id = ?", (document_id,))
        conn.execute("DELETE FROM document_chunks_fts WHERE document_id = ?", (document_id,))
        conn.commit()
    finally:
        conn.close()
    return DeleteResponse(ok=True, document_id=document_id)


init_db()


def awaitable_to_sync(awaitable):
    import asyncio

    return asyncio.run(awaitable)
