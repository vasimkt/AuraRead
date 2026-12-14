"""Protected Admin Console routes: analytics, book/chapter uploads, banners, moderation & audit logs."""

from __future__ import annotations

import re
import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.config import settings
from app.core.security import require_admin
from app.db.database import get_db
from app.db.models import (
    AuditLog,
    Book,
    BookChapter,
    Category,
    FeaturedBanner,
    ReadingProgress,
    Review,
    User,
)


router = APIRouter(prefix="/api/v1/admin", tags=["Admin Console"])


def _slugify(value: str) -> str:
    clean = re.sub(r"[^a-zA-Z0-9]+", "-", value.lower()).strip("-")
    return f"{clean}-{uuid.uuid4().hex[:6]}" if clean else uuid.uuid4().hex[:8]


def _save_upload(upload: UploadFile, subdir: str) -> str:
    target_dir = settings.STORAGE_DIR / subdir
    target_dir.mkdir(parents=True, exist_ok=True)
    ext = Path(upload.filename or "file.bin").suffix.lower() or ".bin"
    safe_name = f"{uuid.uuid4().hex[:12]}{ext}"
    dest = target_dir / safe_name
    dest.write_bytes(upload.file.read())
    return f"/api/v1/media/{subdir}/{safe_name}"


def _audit(db: Session, admin: User, action: str, target_type: str, target_id: str, details: str) -> None:
    db.add(
        AuditLog(
            actor_user_id=admin.id,
            actor_email=admin.email,
            action=action,
            target_type=target_type,
            target_id=target_id,
            details=details,
        )
    )


@router.get("/analytics")
def get_analytics(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    total_users = db.scalar(select(func.count(User.id))) or 0
    active_readers = db.scalar(select(func.count(func.distinct(ReadingProgress.user_id)))) or 0
    total_books = db.scalar(select(func.count(Book.id)).where(Book.is_archived == False)) or 0  # noqa: E712
    total_chapters = db.scalar(select(func.count(BookChapter.id))) or 0

    top_rows = db.execute(
        select(
            Book.id,
            Book.title,
            Book.author,
            Book.total_duration_seconds,
            func.count(ReadingProgress.id).label("listeners"),
            func.coalesce(func.sum(ReadingProgress.audio_position_seconds), 0).label("seconds_played"),
        )
        .outerjoin(ReadingProgress, ReadingProgress.book_id == Book.id)
        .where(Book.is_archived == False)  # noqa: E712
        .group_by(Book.id)
        .order_by(func.count(ReadingProgress.id).desc(), Book.id.asc())
        .limit(6)
    ).all()

    storage_breakdown = {}
    total_bytes = 0
    for bucket in ("audio", "ebooks", "covers", "uploads"):
        d = settings.STORAGE_DIR / bucket
        b_size = sum(f.stat().st_size for f in d.glob("*") if f.is_file()) if d.exists() else 0
        total_bytes += b_size
        storage_breakdown[bucket] = round(b_size / (1024 * 1024), 3)

    return {
        "total_users": int(total_users),
        "active_readers": int(active_readers),
        "total_books": int(total_books),
        "total_chapters": int(total_chapters),
        "storage_total_mb": round(total_bytes / (1024 * 1024), 3),
        "storage_breakdown_mb": storage_breakdown,
        "most_played_audiobooks": [
            {
                "book_id": r.id,
                "title": r.title,
                "author": r.author,
                "total_duration_seconds": int(r.total_duration_seconds),
                "listeners": int(r.listeners),
                "seconds_played": int(r.seconds_played),
            }
            for r in top_rows
        ],
    }


@router.get("/books")
def admin_list_books(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    books = db.scalars(
        select(Book).options(selectinload(Book.category), selectinload(Book.chapters)).order_by(Book.id.desc())
    ).all()
    return [
        {
            "id": b.id,
            "title": b.title,
            "author": b.author,
            "narrator": b.narrator,
            "category_id": b.category_id,
            "category_name": b.category.name if b.category else "General",
            "language": b.language,
            "tags": b.tags,
            "description": b.description,
            "cover_url": b.cover_url,
            "ebook_file_url": b.ebook_file_url,
            "total_pages": b.total_pages,
            "total_duration_seconds": b.total_duration_seconds,
            "has_ebook": b.has_ebook,
            "has_audiobook": b.has_audiobook,
            "is_featured": b.is_featured,
            "is_trending": b.is_trending,
            "is_archived": b.is_archived,
            "chapters": [
                {
                    "id": c.id,
                    "chapter_number": c.chapter_number,
                    "title": c.title,
                    "audio_url": c.audio_url,
                    "duration_seconds": c.duration_seconds,
                    "content_text": c.content_text,
                }
                for c in b.chapters
            ],
        }
        for b in books
    ]


@router.post("/books", status_code=201)
def admin_create_book(
    title: str = Form(...),
    author: str = Form(...),
    narrator: str = Form("AuraRead Studio"),
    category_id: Optional[int] = Form(None),
    language: str = Form("English"),
    tags: str = Form(""),
    description: str = Form(...),
    total_pages: int = Form(10),
    is_featured: bool = Form(False),
    is_trending: bool = Form(False),
    cover_file: Optional[UploadFile] = File(None),
    ebook_file: Optional[UploadFile] = File(None),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    cover_url = _save_upload(cover_file, "covers") if cover_file and cover_file.filename else "/api/v1/media/covers/meditations.svg"
    ebook_url = _save_upload(ebook_file, "ebooks") if ebook_file and ebook_file.filename else None

    book = Book(
        title=title.strip(),
        slug=_slugify(title),
        author=author.strip(),
        narrator=narrator.strip(),
        category_id=category_id,
        language=language.strip(),
        tags=tags.strip(),
        description=description.strip(),
        cover_url=cover_url,
        ebook_file_url=ebook_url,
        total_pages=max(1, total_pages),
        has_ebook=True,
        has_audiobook=False,
        is_featured=is_featured,
        is_trending=is_trending,
        is_archived=False,
    )
    db.add(book)
    db.flush()
    _audit(db, admin, "BOOK_CREATED", "book", str(book.id), f"Created book '{book.title}'")
    db.commit()
    db.refresh(book)
    return {"id": book.id, "title": book.title, "cover_url": book.cover_url, "ebook_file_url": book.ebook_file_url}


class BookPatchRequest(BaseModel):
    title: Optional[str] = None
    author: Optional[str] = None
    narrator: Optional[str] = None
    category_id: Optional[int] = None
    description: Optional[str] = None
    is_featured: Optional[bool] = None
    is_trending: Optional[bool] = None
    is_archived: Optional[bool] = None


@router.patch("/books/{book_id}")
def admin_update_book(
    book_id: int,
    payload: BookPatchRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    book = db.get(Book, book_id)
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(book, k, v)
    _audit(db, admin, "BOOK_UPDATED", "book", str(book.id), f"Updated book '{book.title}'")
    db.commit()
    return {"id": book.id, "title": book.title, "is_archived": book.is_archived, "is_featured": book.is_featured}


@router.post("/books/{book_id}/chapters", status_code=201)
def admin_add_chapter(
    book_id: int,
    chapter_number: int = Form(...),
    title: str = Form(...),
    content_text: str = Form(...),
    duration_seconds: int = Form(18),
    audio_file: Optional[UploadFile] = File(None),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    book = db.get(Book, book_id)
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")

    audio_url = _save_upload(audio_file, "audio") if audio_file and audio_file.filename else None
    ch = BookChapter(
        book_id=book_id,
        chapter_number=chapter_number,
        title=title.strip(),
        content_text=content_text.strip(),
        ebook_anchor=f"ch-{chapter_number}",
        audio_url=audio_url,
        duration_seconds=max(0, duration_seconds),
    )
    db.add(ch)
    db.flush()

    all_chapters = db.scalars(select(BookChapter).where(BookChapter.book_id == book_id)).all()
    book.total_duration_seconds = sum(c.duration_seconds for c in all_chapters)
    book.has_audiobook = any(bool(c.audio_url) for c in all_chapters)

    _audit(db, admin, "CHAPTER_ADDED", "book_chapter", str(ch.id), f"Added Ch {chapter_number} to '{book.title}'")
    db.commit()
    db.refresh(ch)
    return {
        "id": ch.id,
        "chapter_number": ch.chapter_number,
        "title": ch.title,
        "audio_url": ch.audio_url,
        "duration_seconds": ch.duration_seconds,
    }


@router.delete("/books/{book_id}/chapters/{chapter_id}")
def admin_delete_chapter(
    book_id: int,
    chapter_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    ch = db.get(BookChapter, chapter_id)
    if not ch or ch.book_id != book_id:
        raise HTTPException(status_code=404, detail="Chapter not found")
    db.delete(ch)
    db.flush()
    book = db.get(Book, book_id)
    if book:
        rem = db.scalars(select(BookChapter).where(BookChapter.book_id == book_id)).all()
        book.total_duration_seconds = sum(c.duration_seconds for c in rem)
        book.has_audiobook = any(bool(c.audio_url) for c in rem)
    _audit(db, admin, "CHAPTER_DELETED", "book_chapter", str(chapter_id), f"Deleted chapter {chapter_id}")
    db.commit()
    return {"status": "deleted"}


class CategoryUpsertRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    description: str = ""
    color_hex: str = "#10b981"
    sort_order: int = 0


@router.post("/categories", status_code=201)
def admin_create_category(
    payload: CategoryUpsertRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    cat = Category(
        name=payload.name.strip(),
        slug=_slugify(payload.name),
        description=payload.description.strip(),
        color_hex=payload.color_hex,
        sort_order=payload.sort_order,
    )
    db.add(cat)
    db.flush()
    _audit(db, admin, "CATEGORY_CREATED", "category", str(cat.id), f"Created category '{cat.name}'")
    db.commit()
    db.refresh(cat)
    return {"id": cat.id, "name": cat.name, "slug": cat.slug, "color_hex": cat.color_hex}


@router.delete("/categories/{category_id}")
def admin_delete_category(
    category_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    cat = db.get(Category, category_id)
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    db.delete(cat)
    _audit(db, admin, "CATEGORY_DELETED", "category", str(category_id), f"Deleted category '{cat.name}'")
    db.commit()
    return {"status": "deleted"}


class BannerCreateRequest(BaseModel):
    title: str
    subtitle: str
    category_id: Optional[int] = None
    book_id: Optional[int] = None
    accent_hex: str = "#10b981"
    is_active: bool = True
    sort_order: int = 0


@router.get("/banners")
def admin_list_banners(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    rows = db.scalars(select(FeaturedBanner).order_by(FeaturedBanner.sort_order, FeaturedBanner.id)).all()
    return [
        {
            "id": b.id,
            "title": b.title,
            "subtitle": b.subtitle,
            "category_id": b.category_id,
            "book_id": b.book_id,
            "accent_hex": b.accent_hex,
            "is_active": b.is_active,
        }
        for b in rows
    ]


@router.post("/banners", status_code=201)
def admin_create_banner(
    payload: BannerCreateRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    banner = FeaturedBanner(**payload.model_dump())
    db.add(banner)
    db.flush()
    _audit(db, admin, "BANNER_CREATED", "featured_banner", str(banner.id), f"Created banner '{banner.title}'")
    db.commit()
    db.refresh(banner)
    return {"id": banner.id, "title": banner.title, "is_active": banner.is_active}


@router.delete("/banners/{banner_id}")
def admin_delete_banner(
    banner_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    b = db.get(FeaturedBanner, banner_id)
    if not b:
        raise HTTPException(status_code=404, detail="Banner not found")
    db.delete(b)
    _audit(db, admin, "BANNER_DELETED", "featured_banner", str(banner_id), f"Deleted banner '{b.title}'")
    db.commit()
    return {"status": "deleted"}


@router.get("/users")
def admin_list_users(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    users = db.scalars(select(User).order_by(User.id.asc())).all()
    return [
        {
            "id": u.id,
            "email": u.email,
            "full_name": u.full_name,
            "role": u.role,
            "status": u.status,
            "theme_pref": u.theme_pref,
            "created_at": u.created_at.isoformat() if u.created_at else None,
        }
        for u in users
    ]


class UserStatusRequest(BaseModel):
    status: str = Field(..., pattern="^(active|suspended)$")


@router.patch("/users/{user_id}/status")
def admin_toggle_user_status(
    user_id: int,
    payload: UserStatusRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot suspend active admin self")
    user.status = payload.status
    _audit(db, admin, "USER_STATUS_CHANGED", "user", str(user.id), f"Set user status to {payload.status}")
    db.commit()
    return {"id": user.id, "email": user.email, "status": user.status}


@router.get("/reviews")
def admin_list_reviews(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    reviews = db.scalars(
        select(Review).options(selectinload(Review.user)).order_by(Review.created_at.desc())
    ).all()
    book_titles = {b.id: b.title for b in db.scalars(select(Book)).all()}
    return [
        {
            "id": r.id,
            "book_id": r.book_id,
            "book_title": book_titles.get(r.book_id, "Book"),
            "user_email": r.user.email if r.user else "",
            "user_name": r.user.full_name if r.user else "",
            "rating": r.rating,
            "comment": r.comment,
            "is_hidden": r.is_hidden,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in reviews
    ]


class ReviewModerationRequest(BaseModel):
    is_hidden: bool


@router.patch("/reviews/{review_id}")
def admin_moderate_review(
    review_id: int,
    payload: ReviewModerationRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    rev = db.get(Review, review_id)
    if not rev:
        raise HTTPException(status_code=404, detail="Review not found")
    rev.is_hidden = payload.is_hidden
    _audit(db, admin, "REVIEW_MODERATED", "review", str(review_id), f"Set hidden={payload.is_hidden}")
    db.commit()
    return {"id": rev.id, "is_hidden": rev.is_hidden}


@router.get("/audit-logs")
def admin_audit_logs(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    logs = db.scalars(select(AuditLog).order_by(AuditLog.id.desc()).limit(100)).all()
    return [
        {
            "id": l.id,
            "actor_email": l.actor_email,
            "action": l.action,
            "target_type": l.target_type,
            "target_id": l.target_id,
            "details": l.details,
            "created_at": l.created_at.isoformat() if l.created_at else None,
        }
        for l in logs
    ]
