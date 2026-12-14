"""Environment-driven settings for AuraRead API."""

from __future__ import annotations

from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_ROOT = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BACKEND_ROOT.parent


class Settings(BaseSettings):
    APP_NAME: str = "AuraRead API"
    DATABASE_URL: str = "mysql+pymysql://root:@127.0.0.1:3306/auraread?charset=utf8mb4"
    JWT_SECRET: str = "auraread-dev-jwt-secret-change-in-production-94f2a8c1"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 45
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    STORAGE_DIR: Path = BACKEND_ROOT / "storage"

    model_config = SettingsConfigDict(env_file=str(BACKEND_ROOT / ".env"), extra="ignore")


settings = Settings()
