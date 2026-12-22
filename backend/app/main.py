from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.api import auth, dashboard, payments, reports, rooms, settings, tenant_portal, tenants
from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine, ensure_schema_migrations
from app.services.seed import backfill_tenant_portal_passwords, seed_demo_data_if_empty


@asynccontextmanager
async def lifespan(_app: FastAPI):
    app_settings = get_settings()
    # Validate JWT secret early on startup
    _ = app_settings.resolved_jwt_secret
    Base.metadata.create_all(bind=engine)
    ensure_schema_migrations()
    if app_settings.DEMO_SEED_ENABLED:
        with SessionLocal() as db:
            seed_demo_data_if_empty(db)
            backfill_tenant_portal_passwords(db)
    yield


app_settings = get_settings()

app = FastAPI(
    title="PG PayTrack API",
    version="1.0.0",
    description="Production-grade API for Indian PG rent, room, and payment management.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=app_settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api")
app.include_router(dashboard.router, prefix="/api")
app.include_router(rooms.router, prefix="/api")
app.include_router(tenants.router, prefix="/api")
app.include_router(payments.router, prefix="/api")
app.include_router(reports.router, prefix="/api")
app.include_router(settings.router, prefix="/api")
app.include_router(tenant_portal.router, prefix="/api")


@app.get("/api/health")
def health_check():
    with SessionLocal() as db:
        db.execute(text("SELECT 1"))
    return {"status": "ok", "service": "pg-paytrack-api"}
