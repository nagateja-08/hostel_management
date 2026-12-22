from __future__ import annotations

from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.core.config import get_settings


def normalize_database_url(raw_url: str) -> str:
    url = raw_url.strip()
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://") :]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://") :]
    return url


settings = get_settings()
SQLALCHEMY_DATABASE_URL = normalize_database_url(settings.DATABASE_URL)

is_sqlite = SQLALCHEMY_DATABASE_URL.startswith("sqlite")
engine_kwargs: dict = {"pool_pre_ping": True}
if is_sqlite:
    engine_kwargs["connect_args"] = {"check_same_thread": False}

engine = create_engine(SQLALCHEMY_DATABASE_URL, **engine_kwargs)


@event.listens_for(Engine, "connect")
def _set_sqlite_pragma(dbapi_connection, _connection_record):
    if is_sqlite:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def ensure_schema_migrations() -> None:
    """Safely add new columns to existing SQLite/PostgreSQL databases without dropping data."""
    inspector = inspect(engine)
    if "tenants" not in inspector.get_table_names():
        return
    cols = {c["name"] for c in inspector.get_columns("tenants")}
    with engine.begin() as conn:
        if "password_hash" not in cols:
            conn.execute(
                text("ALTER TABLE tenants ADD COLUMN password_hash VARCHAR(255) NOT NULL DEFAULT ''")
            )
        if "portal_active" not in cols:
            default_true = "1" if is_sqlite else "TRUE"
            conn.execute(
                text(f"ALTER TABLE tenants ADD COLUMN portal_active BOOLEAN NOT NULL DEFAULT {default_true}")
            )

