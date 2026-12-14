"""Public & authenticated discovery routes for categories, featured banners, books, and chapters."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.core.security import get_optional_user
from app.db.database import get_db
from app.db.models import Book, Category, FeaturedBanner, ReadingProgress, Review, User, UserLibrary


router = APIRouter(prefix="/api/v1", tags=["Catalog & Discovery"])


def _book_summary(book: Book, avg_rating: float, review_count: int) -> dict:
    return {
        "id": book.id,
        "title": book.title,
        "slug": book.slug,
        "author": book.author,
        "narrator": book.narrator,
        "category_id": book.category_id,
        "category_name": book.category.name if book.category else "General",
        "category_color": book.category.color_hex if book.category else "#10b981",
        "language": book.language,
        "tags": [t.strip() for t in book.tags.split(",") if t.strip()],
        "description": book.description,
        "cover_url": book.cover_url,
        "ebook_file_url": book.ebook_file_url,
        "total_pages": book.total_pages,
        "total_duration_seconds": book.total_duration_seconds,
        "has_ebook": book.has_ebook,
        "has_audiobook": book.has_audiobook,
        "is_featured": book.is_featured,
        "is_trending": book.is_trending,
        "is_archived": book.is_archived,
        "average_rating": round(float(avg_rating or 0.0), 2),
        "review_count": int(review_count or 0),
        "chapter_count": len(book.chapters),
    }


@router.get("/categories")
def list_categories(db: Session = Depends(get_db)):
    cats = db.scalars(select(Category).order_by(Category.sort_order, Category.name)).all()
    return [
        {
            "id": c.id,
            "name": c.name,
            "slug": c.slug,
            "description": c.description,
            "color_hex": c.color_hex,
            "sort_order": c.sort_order,
        }
        for c in cats
    ]


@router.get("/banners")
def list_banners(db: Session = Depends(get_db)):
    banners = db.scalars(
        select(FeaturedBanner).where(FeaturedBanner.is_active == True).order_by(FeaturedBanner.sort_order)  # noqa: E712
    ).all()
    return [
        {
            "id": b.id,
            "title": b.title,
            "subtitle": b.subtitle,
            "category_id": b.category_id,
            "book_id": b.book_id,
            "image_url": b.image_url,
            "accent_hex": b.accent_hex,
        }
        for b in banners
    ]


@router.get("/books")
def list_books(
    q: Optional[str] = None,
    category_id: Optional[int] = None,
    featured: Optional[bool] = None,
    trending: Optional[bool] = None,
    has_audiobook: Optional[bool] = None,
    db: Session = Depends(get_db),
):
    stmt = (
        select(Book)
        .options(selectinload(Book.category), selectinload(Book.chapters))
        .where(Book.is_archived == False)  # noqa: E712
    )
    if category_id is not None:
        stmt = stmt.where(Book.category_id == category_id)
    if featured is not None:
        stmt = stmt.where(Book.is_featured == featured)
    if trending is not None:
        stmt = stmt.where(Book.is_trending == trending)
    if has_audiobook is not None:
        stmt = stmt.where(Book.has_audiobook == has_audiobook)
    if q and q.strip():
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Book.title.ilike(like),
                Book.author.ilike(like),
                Book.narrator.ilike(like),
                Book.tags.ilike(like),
            )
        )

    books = db.scalars(stmt.order_by(Book.is_featured.desc(), Book.id.desc())).all()
    rating_rows = db.execute(
        select(Review.book_id, func.avg(Review.rating), func.count(Review.id))
        .where(Review.is_hidden == False)  # noqa: E712
        .group_by(Review.book_id)
    ).all()
    ratings_map = {bid: (float(avg_r), int(cnt)) for bid, avg_r, cnt in rating_rows}

    return [_book_summary(b, *ratings_map.get(b.id, (0.0, 0))) for b in books]


@router.get("/books/{book_id}")
def get_book_detail(
    book_id: int,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    book = db.scalar(
        select(Book)
        .options(selectinload(Book.category), selectinload(Book.chapters))
        .where(Book.id == book_id)
    )
    if not book or book.is_archived:
        raise HTTPException(status_code=404, detail="Book not found")

    reviews = db.scalars(
        select(Review)
        .options(selectinload(Review.user))
        .where(Review.book_id == book_id, Review.is_hidden == False)  # noqa: E712
        .order_by(Review.created_at.desc())
    ).all()
    avg_rating = sum(r.rating for r in reviews) / len(reviews) if reviews else 0.0

    progress_data = None
    library_data = None
    if user:
        prog = db.scalar(
            select(ReadingProgress).where(
                ReadingProgress.user_id == user.id,
                ReadingProgress.book_id == book_id,
            )
        )
        if prog:
            progress_data = {
                "chapter_id": prog.chapter_id,
                "page_number": prog.page_number,
                "scroll_percentage": float(prog.scroll_percentage),
                "audio_position_seconds": prog.audio_position_seconds,
                "last_mode": prog.last_mode,
                "updated_at": prog.updated_at.isoformat() if prog.updated_at else None,
            }
        lib = db.scalar(
            select(UserLibrary).where(
                UserLibrary.user_id == user.id,
                UserLibrary.book_id == book_id,
            )
        )
        if lib:
            library_data = {
                "shelf_status": lib.shelf_status,
                "is_offline": lib.is_offline,
            }

    detail = _book_summary(book, avg_rating, len(reviews))
    detail["chapters"] = [
        {
            "id": ch.id,
            "chapter_number": ch.chapter_number,
            "title": ch.title,
            "content_text": ch.content_text,
            "ebook_anchor": ch.ebook_anchor,
            "audio_url": ch.audio_url,
            "duration_seconds": ch.duration_seconds,
        }
        for ch in book.chapters
    ]
    detail["reviews"] = [
        {
            "id": r.id,
            "user_id": r.user_id,
            "reviewer_name": r.user.full_name if r.user else "Reader",
            "rating": r.rating,
            "comment": r.comment,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in reviews
    ]
    detail["progress"] = progress_data
    detail["library"] = library_data
    return detail
