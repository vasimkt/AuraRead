"""FastAPI entrypoint for AuraRead REST API & Range-Streaming backend."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.db.bootstrap import initialize_database_and_media
from app.routers import admin, auth, catalog, media, reader


@asynccontextmanager
async def lifespan(_app: FastAPI):
    initialize_database_and_media(run_seed=True)
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description="Production REST API for AuraRead Audiobook & E-Book Platform with Whispersync & HTTP 206 Streaming.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Range", "Accept-Ranges", "Content-Length"],
)

app.include_router(auth.router)
app.include_router(catalog.router)
app.include_router(reader.router)
app.include_router(media.router)
app.include_router(admin.router)


@app.get("/health")
def health():
    return {"status": "ok", "service": settings.APP_NAME}
