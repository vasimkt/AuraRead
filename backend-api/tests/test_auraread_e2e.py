"""End-to-end tests for AuraRead FastAPI + MySQL API, RBAC, Whispersync, and HTTP 206 streaming."""

from __future__ import annotations

import uuid

from fastapi.testclient import TestClient

from app.db.bootstrap import initialize_database_and_media
from app.main import app


# Ensure clean MySQL schema, seeds, and sample audio/cover files before running tests
initialize_database_and_media(run_seed=True)
client = TestClient(app)


def test_health_and_public_catalog() -> None:
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    cats = client.get("/api/v1/categories")
    assert cats.status_code == 200
    assert len(cats.json()) >= 5

    banners = client.get("/api/v1/banners")
    assert banners.status_code == 200
    assert len(banners.json()) >= 2

    books = client.get("/api/v1/books?q=Aurelius")
    assert books.status_code == 200
    items = books.json()
    assert len(items) >= 1
    assert items[0]["title"] == "Meditations"


def test_http_206_range_audio_streaming() -> None:
    r = client.get(
        "/api/v1/media/audio/meditations_ch1.wav",
        headers={"Range": "bytes=0-1023"},
    )
    assert r.status_code == 206
    assert r.headers["accept-ranges"] == "bytes"
    assert r.headers["content-range"].startswith("bytes 0-1023/")
    assert len(r.content) == 1024

    # Traversal guard
    bad = client.get("/api/v1/media/audio/../../main.py")
    assert bad.status_code in (400, 404)


def test_auth_refresh_password_reset_and_rbac() -> None:
    # Seeded user cannot access admin login or admin analytics
    u_login = client.post(
        "/api/v1/auth/login",
        json={"email": "reader@auraread.app", "password": "Reader@1234"},
    )
    assert u_login.status_code == 200
    u_tokens = u_login.json()
    u_hdr = {"Authorization": f"Bearer {u_tokens['access_token']}"}

    assert client.post(
        "/api/v1/auth/admin-login",
        json={"email": "reader@auraread.app", "password": "Reader@1234"},
    ).status_code == 403
    assert client.get("/api/v1/admin/analytics", headers=u_hdr).status_code == 403

    # Refresh token flow
    ref = client.post("/api/v1/auth/refresh", json={"refresh_token": u_tokens["refresh_token"]})
    assert ref.status_code == 200
    assert "access_token" in ref.json()

    # Register fresh user + forgot/reset password
    temp_email = f"temp-{uuid.uuid4().hex[:6]}@auraread.app"
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": temp_email, "full_name": "Test Reader", "password": "Password123"},
    )
    assert reg.status_code == 201

    fp = client.post("/api/v1/auth/forgot-password", json={"email": temp_email})
    assert fp.status_code == 200
    code = fp.json()["dev_reset_code"]

    rp = client.post(
        "/api/v1/auth/reset-password",
        json={"email": temp_email, "reset_code": code, "new_password": "NewPassword123"},
    )
    assert rp.status_code == 200
    assert client.post(
        "/api/v1/auth/login",
        json={"email": temp_email, "password": "NewPassword123"},
    ).status_code == 200


def test_whispersync_bookmarks_and_library() -> None:
    u_login = client.post(
        "/api/v1/auth/login",
        json={"email": "reader@auraread.app", "password": "Reader@1234"},
    ).json()
    hdr = {"Authorization": f"Bearer {u_login['access_token']}"}

    # Sync reading & audio timestamp
    sync = client.put(
        "/api/v1/progress/2",
        headers=hdr,
        json={
            "chapter_id": 4,
            "page_number": 5,
            "scroll_percentage": 55.5,
            "audio_position_seconds": 11,
            "last_mode": "listen",
        },
    )
    assert sync.status_code == 200
    assert sync.json()["audio_position_seconds"] == 11

    prog = client.get("/api/v1/progress/2", headers=hdr)
    assert prog.status_code == 200
    assert prog.json()["last_mode"] == "listen"

    # Bookmark + highlight
    bm = client.post(
        "/api/v1/bookmarks/2",
        headers=hdr,
        json={
            "chapter_id": 4,
            "kind": "highlight",
            "page_number": 5,
            "highlighted_text": "All warfare is based on strategy.",
            "note_text": "Chapter 1 key note",
        },
    )
    assert bm.status_code == 200
    bm_id = bm.json()["id"]
    assert client.delete(f"/api/v1/bookmarks/{bm_id}", headers=hdr).status_code == 200


def test_admin_analytics_crud_and_moderation() -> None:
    a_login = client.post(
        "/api/v1/auth/admin-login",
        json={"email": "admin@auraread.app", "password": "Admin@1234"},
    )
    assert a_login.status_code == 200
    hdr = {"Authorization": f"Bearer {a_login.json()['access_token']}"}

    analytics = client.get("/api/v1/admin/analytics", headers=hdr)
    assert analytics.status_code == 200
    assert analytics.json()["total_books"] >= 3
    assert analytics.json()["storage_total_mb"] > 0

    created = client.post(
        "/api/v1/admin/books",
        headers=hdr,
        data={
            "title": "Pytest Handbook",
            "author": "QA Bot",
            "narrator": "Test Voice",
            "description": "Automated verification title",
            "total_pages": "5",
        },
    )
    assert created.status_code == 201
    book_id = created.json()["id"]

    ch = client.post(
        f"/api/v1/admin/books/{book_id}/chapters",
        headers=hdr,
        data={"chapter_number": "1", "title": "Chapter One", "content_text": "Hello AuraRead.", "duration_seconds": "10"},
        files={"audio_file": ("test.wav", b"RIFF0000WAVEfmt ", "audio/wav")},
    )
    assert ch.status_code == 201

    logs = client.get("/api/v1/admin/audit-logs", headers=hdr)
    assert logs.status_code == 200
    assert any(l["action"] == "CHAPTER_ADDED" for l in logs.json())

    # Archive temporary test book cleanly so catalog stays clean
    arch = client.patch(f"/api/v1/admin/books/{book_id}", headers=hdr, json={"is_archived": True})
    assert arch.status_code == 200
