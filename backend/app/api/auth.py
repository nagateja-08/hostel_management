from __future__ import annotations

import re

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_owner, get_current_tenant
from app.core.database import get_db
from app.core.security import create_access_token, hash_password, verify_password
from app.models.models import DEFAULT_REMINDER_TEMPLATE, Owner, PropertySettings, Room, Tenant
from app.schemas.schemas import (
    AuthResponse,
    OwnerLoginRequest,
    OwnerOut,
    OwnerRegisterRequest,
    TenantAuthResponse,
    TenantLoginRequest,
    TenantPortalUser,
)

router = APIRouter(prefix="/auth", tags=["auth"])


def _serialize_owner(owner: Owner, db: Session) -> OwnerOut:
    ps = db.scalar(select(PropertySettings).where(PropertySettings.owner_id == owner.id))
    return OwnerOut(
        id=owner.id,
        full_name=owner.full_name,
        email=owner.email,
        phone=owner.phone,
        property_name=ps.property_name if ps else "My PG Residency",
        role="admin",
        created_at=owner.created_at,
    )


def serialize_tenant_portal_user(tenant: Tenant, db: Session) -> TenantPortalUser:
    ps = db.scalar(select(PropertySettings).where(PropertySettings.owner_id == tenant.owner_id))
    room = (
        db.scalar(select(Room).where(Room.id == tenant.room_id))
        if tenant.room_id is not None
        else None
    )
    return TenantPortalUser(
        id=tenant.id,
        owner_id=tenant.owner_id,
        full_name=tenant.full_name,
        phone=tenant.phone,
        email=tenant.email,
        room_id=tenant.room_id,
        room_number=room.room_number if room else "-",
        property_name=ps.property_name if ps else "PG Residency",
        status=tenant.status,
        role="tenant",
    )


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: OwnerRegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    existing = db.scalar(select(Owner).where(Owner.email == email))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )

    owner = Owner(
        full_name=payload.full_name.strip(),
        email=email,
        phone=payload.phone,
        password_hash=hash_password(payload.password),
    )
    db.add(owner)
    db.flush()

    settings = PropertySettings(
        owner_id=owner.id,
        property_name=payload.property_name.strip(),
        contact_phone=payload.phone,
        reminder_template=DEFAULT_REMINDER_TEMPLATE,
    )
    db.add(settings)
    db.commit()
    db.refresh(owner)

    token = create_access_token(owner.id, owner.email, role="admin", owner_id=owner.id)
    return AuthResponse(access_token=token, role="admin", owner=_serialize_owner(owner, db))


@router.post("/login", response_model=AuthResponse)
def login(payload: OwnerLoginRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    owner = db.scalar(select(Owner).where(Owner.email == email))
    if not owner or not verify_password(payload.password, owner.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid admin email or password",
        )
    token = create_access_token(owner.id, owner.email, role="admin", owner_id=owner.id)
    return AuthResponse(access_token=token, role="admin", owner=_serialize_owner(owner, db))


@router.get("/me", response_model=OwnerOut)
def get_me(owner: Owner = Depends(get_current_owner), db: Session = Depends(get_db)):
    return _serialize_owner(owner, db)


@router.post("/tenant/login", response_model=TenantAuthResponse)
def tenant_login(payload: TenantLoginRequest, db: Session = Depends(get_db)):
    raw_id = payload.identifier.strip()
    digits = re.sub(r"\D", "", raw_id)
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    if len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]

    conditions = [func.lower(Tenant.email) == raw_id.lower()]
    if len(digits) == 10:
        conditions.append(Tenant.phone == digits)

    tenant = db.scalar(
        select(Tenant)
        .where(or_(*conditions))
        .order_by(Tenant.status.asc(), Tenant.id.desc())
    )
    if not tenant or not tenant.password_hash or not verify_password(payload.password, tenant.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid resident email/phone or password",
        )
    if not tenant.portal_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Resident portal access has been disabled by your PG admin",
        )

    token = create_access_token(
        tenant.id,
        tenant.email or tenant.phone,
        role="tenant",
        owner_id=tenant.owner_id,
    )
    return TenantAuthResponse(
        access_token=token,
        role="tenant",
        tenant=serialize_tenant_portal_user(tenant, db),
    )


@router.get("/tenant/me", response_model=TenantPortalUser)
def get_tenant_me(tenant: Tenant = Depends(get_current_tenant), db: Session = Depends(get_db)):
    return serialize_tenant_portal_user(tenant, db)
