from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_owner
from app.core.database import get_db
from app.core.security import create_access_token, hash_password, verify_password
from app.models.models import DEFAULT_REMINDER_TEMPLATE, Owner, PropertySettings
from app.schemas.schemas import (
    AuthResponse,
    OwnerLoginRequest,
    OwnerOut,
    OwnerRegisterRequest,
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
        created_at=owner.created_at,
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

    token = create_access_token(owner.id, owner.email)
    return AuthResponse(access_token=token, owner=_serialize_owner(owner, db))


@router.post("/login", response_model=AuthResponse)
def login(payload: OwnerLoginRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    owner = db.scalar(select(Owner).where(Owner.email == email))
    if not owner or not verify_password(payload.password, owner.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    token = create_access_token(owner.id, owner.email)
    return AuthResponse(access_token=token, owner=_serialize_owner(owner, db))


@router.get("/me", response_model=OwnerOut)
def get_me(owner: Owner = Depends(get_current_owner), db: Session = Depends(get_db)):
    return _serialize_owner(owner, db)
