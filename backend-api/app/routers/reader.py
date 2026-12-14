"""Authenticated user library, Whispersync progress sync, bookmarks/highlights/notes, and reviews."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.security import get_current_user
from app.db.database import get_db
from app.db.models import Book, BookmarkNote, ReadingProgress, Review, User, UserLibrary


router = APIRouter(prefix="/api/v1", tags=["Reader & Whispersync"])


class LibraryUpsertRequest(BaseModel):
    shelf_status: str = Field("saved", pattern="^(reading|completed|saved)$")
    is_offline: bool = False


class ProgressSyncRequest(BaseModel):
    chapter_id: Optional[int] = None
    page_number: int = Field(1, ge=1)
    scroll_percentage: float = Field(0.0, ge=0.0, le=100.0)
    audio_position_seconds: int = Field(0, ge=0)
    last_mode: str = Field("read", pattern="^(read|listen)$")


class BookmarkNoteCreateRequest(BaseModel):
    chapter_id: Optional[int] = None
    kind: str = Field("bookmark", pattern="^(bookmark|highlight|note)$")
    page_number: int = Field(1, ge=1)
    audio_timestamp_seconds: int = Field(0, ge=0)
    highlighted_text: Optional[str] = None
    note_text: Optional[str] = None
    color_hex: str = "#fbbf24"


class ReviewCreateRequest(BaseModel):
    rating: int = Field(..., ge=1, le=5)
    comment: str = Field(..., min_length=2, max_length=1200)


@router.get("/library")
def get_my_library(
    shelf: str = "all",
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entries = db.scalars(
        select(UserLibrary).where(UserLibrary.user_id == user.id).order_by(UserLibrary.added_at.desc())
    ).all()
    if not entries:
        return []

    book_ids = [e.book_id for e in entries]
    books = db.scalars(
        select(Book)
        .options(selectinload(Book.category), selectinload(Book.chapters))
        .where(Book.id.in_(book_ids), Book.is_archived == False)  # noqa: E712
    ).all()
    book_map = {b.id: b for b in books}

    progs = db.scalars(
        select(ReadingProgress).where(
            ReadingProgress.user_id == user.id,
            ReadingProgress.book_id.in_(book_ids),
        )
    ).all()
    prog_map = {p.book_id: p for p in progs}

    items = []
    for entry in entries:
        b = book_map.get(entry.book_id)
        if not b:
            continue
        if shelf in ("reading", "completed", "saved") and entry.shelf_status != shelf:
            continue
        if shelf == "offline" and not entry.is_offline:
            continue
        p = prog_map.get(b.id)
        items.append(
            {
                "book_id": b.id,
                "title": b.title,
                "author": b.author,
                "narrator": b.narrator,
                "cover_url": b.cover_url,
                "category_name": b.category.name if b.category else "General",
                "total_duration_seconds": b.total_duration_seconds,
                "has_ebook": b.has_ebook,
                "has_audiobook": b.has_audiobook,
                "shelf_status": entry.shelf_status,
                "is_offline": entry.is_offline,
                "progress": {
                    "chapter_id": p.chapter_id if p else None,
                    "page_number": p.page_number if p else 1,
                    "scroll_percentage": float(p.scroll_percentage) if p else 0.0,
                    "audio_position_seconds": p.audio_position_seconds if p else 0,
                    "last_mode": p.last_mode if p else "read",
                },
            }
        )
    return items


@router.put("/library/{book_id}")
def upsert_library_item(
    book_id: int,
    payload: LibraryUpsertRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    book = db.get(Book, book_id)
    if not book or book.is_archived:
        raise HTTPException(status_code=404, detail="Book not found")

    entry = db.scalar(
        select(UserLibrary).where(UserLibrary.user_id == user.id, UserLibrary.book_id == book_id)
    )
    if entry:
        entry.shelf_status = payload.shelf_status
        entry.is_offline = payload.is_offline
    else:
        entry = UserLibrary(
            user_id=user.id,
            book_id=book_id,
            shelf_status=payload.shelf_status,
            is_offline=payload.is_offline,
        )
        db.add(entry)
    db.commit()
    return {"book_id": book_id, "shelf_status": entry.shelf_status, "is_offline": entry.is_offline}


@router.delete("/library/{book_id}")
def remove_from_library(
    book_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entry = db.scalar(
        select(UserLibrary).where(UserLibrary.user_id == user.id, UserLibrary.book_id == book_id)
    )
    if entry:
        db.delete(entry)
        db.commit()
    return {"status": "removed"}


@router.get("/progress/{book_id}")
def get_progress(
    book_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prog = db.scalar(
        select(ReadingProgress).where(ReadingProgress.user_id == user.id, ReadingProgress.book_id == book_id)
    )
    if not prog:
        return {
            "book_id": book_id,
            "chapter_id": None,
            "page_number": 1,
            "scroll_percentage": 0.0,
            "audio_position_seconds": 0,
            "last_mode": "read",
        }
    return {
        "book_id": book_id,
        "chapter_id": prog.chapter_id,
        "page_number": prog.page_number,
        "scroll_percentage": float(prog.scroll_percentage),
        "audio_position_seconds": prog.audio_position_seconds,
        "last_mode": prog.last_mode,
        "updated_at": prog.updated_at.isoformat() if prog.updated_at else None,
    }


@router.put("/progress/{book_id}")
def sync_progress(
    book_id: int,
    payload: ProgressSyncRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    book = db.get(Book, book_id)
    if not book or book.is_archived:
        raise HTTPException(status_code=404, detail="Book not found")

    prog = db.scalar(
        select(ReadingProgress).where(ReadingProgress.user_id == user.id, ReadingProgress.book_id == book_id)
    )
    if prog:
        prog.chapter_id = payload.chapter_id
        prog.page_number = payload.page_number
        prog.scroll_percentage = payload.scroll_percentage
        prog.audio_position_seconds = payload.audio_position_seconds
        prog.last_mode = payload.last_mode
    else:
        prog = ReadingProgress(
            user_id=user.id,
            book_id=book_id,
            chapter_id=payload.chapter_id,
            page_number=payload.page_number,
            scroll_percentage=payload.scroll_percentage,
            audio_position_seconds=payload.audio_position_seconds,
            last_mode=payload.last_mode,
        )
        db.add(prog)

    # Auto-add to library "reading" / "completed" shelf so Continue Reading shelf stays fresh
    lib = db.scalar(select(UserLibrary).where(UserLibrary.user_id == user.id, UserLibrary.book_id == book_id))
    target_shelf = "completed" if payload.scroll_percentage >= 99.5 else "reading"
    if not lib:
        db.add(UserLibrary(user_id=user.id, book_id=book_id, shelf_status=target_shelf))
    elif target_shelf == "completed" or lib.shelf_status == "saved":
        lib.shelf_status = target_shelf

    db.commit()
    db.refresh(prog)
    return {
        "book_id": book_id,
        "chapter_id": prog.chapter_id,
        "page_number": prog.page_number,
        "scroll_percentage": float(prog.scroll_percentage),
        "audio_position_seconds": prog.audio_position_seconds,
        "last_mode": prog.last_mode,
    }


@router.get("/bookmarks/{book_id}")
def list_bookmarks(
    book_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(BookmarkNote).where(BookmarkNote.user_id == user.id)
    if book_id > 0:
        stmt = stmt.where(BookmarkNote.book_id == book_id)
    rows = db.scalars(stmt.order_by(BookmarkNote.created_at.desc())).all()
    return [
        {
            "id": r.id,
            "book_id": r.book_id,
            "chapter_id": r.chapter_id,
            "kind": r.kind,
            "page_number": r.page_number,
            "audio_timestamp_seconds": r.audio_timestamp_seconds,
            "highlighted_text": r.highlighted_text,
            "note_text": r.note_text,
            "color_hex": r.color_hex,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in rows
    ]


@router.post("/bookmarks/{book_id}")
def create_bookmark(
    book_id: int,
    payload: BookmarkNoteCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = BookmarkNote(
        user_id=user.id,
        book_id=book_id,
        chapter_id=payload.chapter_id,
        kind=payload.kind,
        page_number=payload.page_number,
        audio_timestamp_seconds=payload.audio_timestamp_seconds,
        highlighted_text=payload.highlighted_text,
        note_text=payload.note_text,
        color_hex=payload.color_hex,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {
        "id": row.id,
        "book_id": row.book_id,
        "chapter_id": row.chapter_id,
        "kind": row.kind,
        "page_number": row.page_number,
        "audio_timestamp_seconds": row.audio_timestamp_seconds,
        "highlighted_text": row.highlighted_text,
        "note_text": row.note_text,
        "color_hex": row.color_hex,
    }


@router.delete("/bookmarks/{bookmark_id}")
def delete_bookmark(
    bookmark_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = db.get(BookmarkNote, bookmark_id)
    if not row or row.user_id != user.id:
        raise HTTPException(status_code=404, detail="Bookmark not found")
    db.delete(row)
    db.commit()
    return {"status": "deleted"}


@router.post("/books/{book_id}/reviews")
def upsert_review(
    book_id: int,
    payload: ReviewCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    book = db.get(Book, book_id)
    if not book or book.is_archived:
        raise HTTPException(status_code=404, detail="Book not found")

    existing = db.scalar(select(Review).where(Review.user_id == user.id, Review.book_id == book_id))
    if existing:
        existing.rating = payload.rating
        existing.comment = payload.comment.strip()
        existing.is_hidden = False
        rev = existing
    else:
        rev = Review(
            user_id=user.id,
            book_id=book_id,
            rating=payload.rating,
            comment=payload.comment.strip(),
        )
        db.add(rev)
    db.commit()
    db.refresh(rev)
    return {
        "id": rev.id,
        "user_id": user.id,
        "reviewer_name": user.full_name,
        "rating": rev.rating,
        "comment": rev.comment,
    }
