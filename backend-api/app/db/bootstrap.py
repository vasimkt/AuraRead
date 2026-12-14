"""Idempotent MySQL schema creation, SQL seed runner, and media directory bootstrapper."""

from __future__ import annotations

from urllib.parse import urlparse

import pymysql

from app.core.config import PROJECT_ROOT, settings
from app.db.media_generator import ensure_seed_media


def _parse_mysql_url(db_url: str) -> dict[str, object]:
    normalized = db_url.replace("mysql+pymysql://", "mysql://")
    parsed = urlparse(normalized)
    return {
        "host": parsed.hostname or "127.0.0.1",
        "port": parsed.port or 3306,
        "user": parsed.username or "root",
        "password": parsed.password or "",
        "database": (parsed.path or "/auraread").lstrip("/") or "auraread",
    }


def _execute_sql_script(cursor, sql_text: str) -> None:
    statements = []
    buff = []
    for line in sql_text.splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("--"):
            continue
        buff.append(line)
        if stripped.endswith(";"):
            statements.append("\n".join(buff).rstrip("; \t\r\n"))
            buff.clear()
    if buff:
        statements.append("\n".join(buff).strip())

    for stmt in statements:
        if stmt:
            cursor.execute(stmt)


def initialize_database_and_media(run_seed: bool = True) -> None:
    """Create database & tables from /database/schema.sql and load /database/seed.sql cleanly."""
    ensure_seed_media()
    cfg = _parse_mysql_url(settings.DATABASE_URL)

    conn = pymysql.connect(
        host=str(cfg["host"]),
        port=int(cfg["port"]),
        user=str(cfg["user"]),
        password=str(cfg["password"]),
        charset="utf8mb4",
        autocommit=True,
    )
    try:
        with conn.cursor() as cur:
            schema_file = PROJECT_ROOT / "database" / "schema.sql"
            if schema_file.exists():
                schema_sql = schema_file.read_text(encoding="utf-8")
                schema_sql = schema_sql.replace("auraread", str(cfg["database"]))
                _execute_sql_script(cur, schema_sql)
            if run_seed:
                seed_file = PROJECT_ROOT / "database" / "seed.sql"
                if seed_file.exists():
                    seed_sql = seed_file.read_text(encoding="utf-8")
                    seed_sql = seed_sql.replace("USE auraread;", f"USE {cfg['database']};")
                    _execute_sql_script(cur, seed_sql)
    finally:
        conn.close()
