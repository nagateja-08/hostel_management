from __future__ import annotations

import secrets
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


def _resolve_dev_secret() -> str:
    """Create or reuse a gitignored local development JWT secret without embedding secrets in code."""
    secret_file = Path(__file__).resolve().parents[2] / ".dev_jwt_secret"
    if secret_file.exists():
        stored = secret_file.read_text(encoding="utf-8").strip()
        if len(stored) >= 32:
            return stored
    generated = secrets.token_urlsafe(48)
    try:
        secret_file.write_text(generated, encoding="utf-8")
    except OSError:
        pass
    return generated


class Settings(BaseSettings):
    APP_NAME: str = "PG PayTrack"
    ENVIRONMENT: str = "development"
    DATABASE_URL: str = "sqlite:///./pg_paytrack.db"
    JWT_SECRET_KEY: str = ""
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    FRONTEND_URL: str = ""
    DEMO_SEED_ENABLED: bool = True

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def resolved_jwt_secret(self) -> str:
        secret = self.JWT_SECRET_KEY.strip()
        if self.ENVIRONMENT.lower() == "production":
            if not secret or secret.startswith("change-me"):
                raise RuntimeError(
                    "JWT_SECRET_KEY environment variable must be set to a secure secret in production."
                )
            return secret
        if secret and not secret.startswith("change-me"):
            return secret
        return _resolve_dev_secret()

    @property
    def cors_origin_list(self) -> list[str]:
        origins = [item.strip().rstrip("/") for item in self.CORS_ORIGINS.split(",") if item.strip()]
        if self.FRONTEND_URL.strip():
            fe = self.FRONTEND_URL.strip().rstrip("/")
            if fe not in origins:
                origins.append(fe)
        return origins


@lru_cache
def get_settings() -> Settings:
    return Settings()
