"""HTTP Range (206 Partial Content) streaming and static cover/ebook media routes."""

from __future__ import annotations

import mimetypes
from pathlib import Path

from fastapi import APIRouter, Header, HTTPException
from fastapi.responses import FileResponse, StreamingResponse

from app.core.config import settings


router = APIRouter(prefix="/api/v1/media", tags=["Media Streaming"])

ALLOWED_FOLDERS = {"audio", "covers", "ebooks", "uploads"}
CHUNK_SIZE = 64 * 1024


def _resolve_safe_path(folder: str, filename: str) -> Path:
    if folder not in ALLOWED_FOLDERS:
        raise HTTPException(status_code=404, detail="Media bucket not found")
    base = (settings.STORAGE_DIR / folder).resolve()
    target = (base / filename).resolve()
    if base not in target.parents or not target.is_file():
        raise HTTPException(status_code=404, detail="Media file not found")
    return target


def _guess_mime(path: Path) -> str:
    ext = path.suffix.lower()
    if ext == ".wav":
        return "audio/wav"
    if ext == ".mp3":
        return "audio/mpeg"
    if ext == ".m4b":
        return "audio/mp4"
    if ext == ".svg":
        return "image/svg+xml"
    if ext == ".epub":
        return "application/epub+zip"
    guessed, _ = mimetypes.guess_type(str(path))
    return guessed or "application/octet-stream"


@router.get("/{folder}/{filename}")
def stream_or_serve_media(
    folder: str,
    filename: str,
    range_header: str | None = Header(default=None, alias="Range"),
):
    path = _resolve_safe_path(folder, filename)
    file_size = path.stat().st_size
    media_type = _guess_mime(path)

    if not range_header:
        return FileResponse(
            path=path,
            media_type=media_type,
            headers={"Accept-Ranges": "bytes"},
        )

    # Parse single HTTP byte range: "bytes=start-end"
    try:
        units, _, span = range_header.strip().partition("=")
        if units.lower() != "bytes":
            raise ValueError("Unsupported range unit")
        first_range = span.split(",")[0].strip()
        start_s, _, end_s = first_range.partition("-")
        if start_s == "" and end_s == "":
            raise ValueError("Empty byte range")
        if start_s == "":
            # Suffix range: bytes=-N
            suffix_len = int(end_s)
            start = max(0, file_size - suffix_len)
            end = file_size - 1
        else:
            start = int(start_s)
            end = int(end_s) if end_s else file_size - 1
        if start < 0 or end >= file_size or start > end:
            raise HTTPException(
                status_code=416,
                detail="Requested Range Not Satisfiable",
                headers={"Content-Range": f"bytes */{file_size}"},
            )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid Range header: {exc}") from exc

    content_length = end - start + 1

    def iter_range():
        remaining = content_length
        with open(path, "rb") as f:
            f.seek(start)
            while remaining > 0:
                chunk = f.read(min(CHUNK_SIZE, remaining))
                if not chunk:
                    break
                remaining -= len(chunk)
                yield chunk

    return StreamingResponse(
        iter_range(),
        status_code=206,
        media_type=media_type,
        headers={
            "Content-Range": f"bytes {start}-{end}/{file_size}",
            "Accept-Ranges": "bytes",
            "Content-Length": str(content_length),
        },
    )
