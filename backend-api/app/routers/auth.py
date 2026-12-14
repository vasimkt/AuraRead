"""Authentication, JWT access/refresh tokens, password reset, and user preferences routes."""

from __future__ import annotations

import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.db.database import get_db
from app.db.models import AuditLog, RefreshToken, User


router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])


class RegisterRequest(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=2, max_length=120)
    password: str = Field(..., min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RefreshRequest(BaseModel):
    refresh_token: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    reset_code: str
    new_password: str = Field(..., min_length=6, max_length=128)


class UpdateProfileRequest(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=120)
    avatar_url: Optional[str] = None
    theme_pref: Optional[str] = Field(None, pattern="^(light|sepia|dark)$")
    reader_font_size: Optional[int] = Field(None, ge=12, le=32)
    reader_font_family: Optional[str] = Field(None, pattern="^(serif|sans|mono)$")
    reader_line_spacing: Optional[float] = Field(None, ge=1.1, le=2.4)


def _serialize_user(user: User) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "status": user.status,
        "avatar_url": user.avatar_url,
        "theme_pref": user.theme_pref,
        "reader_font_size": user.reader_font_size,
        "reader_font_family": user.reader_font_family,
        "reader_line_spacing": float(user.reader_line_spacing),
    }


def _issue_token_pair(db: Session, user: User) -> dict:
    access_token = create_access_token(user.id, user.email, user.role)
    refresh_token, jti, expires_at = create_refresh_token(user.id, user.role)
    db.add(RefreshToken(user_id=user.id, token_jti=jti, expires_at=expires_at, revoked=False))
    db.commit()
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": _serialize_user(user),
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    existing = db.scalar(select(User).where(User.email == payload.email.lower()))
    if existing:
        raise HTTPException(status_code=400, detail="Email is already registered")

    user = User(
        email=payload.email.lower(),
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        role="ROLE_USER",
        status="active",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    db.add(
        AuditLog(
            actor_user_id=user.id,
            actor_email=user.email,
            action="USER_REGISTER",
            target_type="user",
            target_id=str(user.id),
            details="Registered new reader account",
        )
    )
    return _issue_token_pair(db, user)


@router.post("/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == payload.email.lower()))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if user.status != "active":
        raise HTTPException(status_code=403, detail="Account has been suspended")

    db.add(
        AuditLog(
            actor_user_id=user.id,
            actor_email=user.email,
            action="USER_LOGIN",
            target_type="user",
            target_id=str(user.id),
            details=f"Logged in with role {user.role}",
        )
    )
    return _issue_token_pair(db, user)


@router.post("/admin-login")
def admin_login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == payload.email.lower()))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid administrator credentials")
    if user.role != "ROLE_ADMIN":
        db.add(
            AuditLog(
                actor_user_id=user.id,
                actor_email=user.email,
                action="ADMIN_LOGIN_DENIED",
                target_type="auth",
                target_id=str(user.id),
                details="Non-admin user attempted admin login",
            )
        )
        db.commit()
        raise HTTPException(status_code=403, detail="Administrator role required")
    if user.status != "active":
        raise HTTPException(status_code=403, detail="Administrator account suspended")

    db.add(
        AuditLog(
            actor_user_id=user.id,
            actor_email=user.email,
            action="ADMIN_LOGIN",
            target_type="auth",
            target_id=str(user.id),
            details="Admin authenticated into web console",
        )
    )
    return _issue_token_pair(db, user)


@router.post("/refresh")
def refresh_token(payload: RefreshRequest, db: Session = Depends(get_db)):
    claims = decode_token(payload.refresh_token)
    if claims.get("type") != "refresh":
        raise HTTPException(status_code=401, detail="Invalid refresh token")

    jti = claims.get("jti", "")
    stored = db.scalar(select(RefreshToken).where(RefreshToken.token_jti == jti))
    if not stored or stored.revoked or stored.expires_at < datetime.now(timezone.utc).replace(tzinfo=None):
        raise HTTPException(status_code=401, detail="Refresh token expired or revoked")

    user = db.get(User, int(claims["sub"]))
    if not user or user.status != "active":
        raise HTTPException(status_code=403, detail="User inactive or missing")

    stored.revoked = True
    return _issue_token_pair(db, user)


@router.post("/logout")
def logout(payload: RefreshRequest, db: Session = Depends(get_db)):
    claims = decode_token(payload.refresh_token)
    jti = claims.get("jti", "")
    stored = db.scalar(select(RefreshToken).where(RefreshToken.token_jti == jti))
    if stored:
        stored.revoked = True
        db.commit()
    return {"status": "logged_out"}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == payload.email.lower()))
    if not user:
        return {"message": "If an account exists, a reset code has been generated."}

    code = f"{secrets.randbelow(900000) + 100000}"
    user.reset_code = code
    user.reset_expires_at = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(minutes=15)
    db.add(
        AuditLog(
            actor_user_id=user.id,
            actor_email=user.email,
            action="PASSWORD_RESET_REQUESTED",
            target_type="user",
            target_id=str(user.id),
            details="Generated 6-digit recovery code",
        )
    )
    db.commit()
    # Returned in dev demo mode so password reset flow can be tested end-to-end without SMTP server
    return {"message": "Reset code generated.", "dev_reset_code": code}


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == payload.email.lower()))
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    if (
        not user
        or not user.reset_code
        or user.reset_code != payload.reset_code.strip()
        or not user.reset_expires_at
        or user.reset_expires_at < now
    ):
        raise HTTPException(status_code=400, detail="Invalid or expired reset code")

    user.password_hash = hash_password(payload.new_password)
    user.reset_code = None
    user.reset_expires_at = None
    db.add(
        AuditLog(
            actor_user_id=user.id,
            actor_email=user.email,
            action="PASSWORD_RESET_COMPLETED",
            target_type="user",
            target_id=str(user.id),
            details="Password updated via reset code",
        )
    )
    db.commit()
    return {"status": "password_updated"}


@router.get("/me")
def get_me(user: User = Depends(get_current_user)):
    return _serialize_user(user)


@router.patch("/me")
def update_me(
    payload: UpdateProfileRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    for field_name, val in payload.model_dump(exclude_unset=True).items():
        setattr(user, field_name, val)
    db.commit()
    db.refresh(user)
    return _serialize_user(user)
