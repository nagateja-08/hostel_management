from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_owner
from app.core.database import get_db
from app.core.security import hash_password, verify_password
from app.models.models import DEFAULT_REMINDER_TEMPLATE, Owner, PropertySettings
from app.schemas.schemas import ChangePasswordRequest, SettingsOut, SettingsUpdateRequest
from app.services.ledger import to_decimal, to_float

router = APIRouter(prefix="/settings", tags=["settings"])


def _ensure_settings(db: Session, owner: Owner) -> PropertySettings:
    ps = db.scalar(select(PropertySettings).where(PropertySettings.owner_id == owner.id))
    if ps is None:
        ps = PropertySettings(
            owner_id=owner.id,
            property_name="My PG Residency",
            contact_phone=owner.phone,
            reminder_template=DEFAULT_REMINDER_TEMPLATE,
        )
        db.add(ps)
        db.commit()
        db.refresh(ps)
    return ps


def _serialize_settings(owner: Owner, ps: PropertySettings) -> SettingsOut:
    return SettingsOut(
        owner_name=owner.full_name,
        owner_email=owner.email,
        owner_phone=owner.phone,
        property_name=ps.property_name,
        property_address=ps.property_address,
        contact_phone=ps.contact_phone,
        upi_id=ps.upi_id,
        default_monthly_rent=to_float(ps.default_monthly_rent),
        default_security_deposit=to_float(ps.default_security_deposit),
        default_due_day=ps.default_due_day,
        grace_period_days=ps.grace_period_days,
        reminder_channel=ps.reminder_channel,
        auto_reminder_enabled=ps.auto_reminder_enabled,
        reminder_days_before=ps.reminder_days_before,
        reminder_template=ps.reminder_template,
    )


@router.get("", response_model=SettingsOut)
def get_settings(
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    ps = _ensure_settings(db, owner)
    return _serialize_settings(owner, ps)


@router.put("", response_model=SettingsOut)
def update_settings(
    payload: SettingsUpdateRequest,
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    ps = _ensure_settings(db, owner)

    if payload.owner_name is not None:
        owner.full_name = payload.owner_name.strip()
    if payload.owner_phone is not None:
        owner.phone = payload.owner_phone
    if payload.property_name is not None:
        ps.property_name = payload.property_name.strip()
    if payload.property_address is not None:
        ps.property_address = payload.property_address.strip()
    if payload.contact_phone is not None:
        ps.contact_phone = payload.contact_phone.strip()
    if payload.upi_id is not None:
        ps.upi_id = payload.upi_id.strip()
    if payload.default_monthly_rent is not None:
        ps.default_monthly_rent = to_decimal(payload.default_monthly_rent)
    if payload.default_security_deposit is not None:
        ps.default_security_deposit = to_decimal(payload.default_security_deposit)
    if payload.default_due_day is not None:
        ps.default_due_day = payload.default_due_day
    if payload.grace_period_days is not None:
        ps.grace_period_days = payload.grace_period_days
    if payload.reminder_channel is not None:
        ps.reminder_channel = payload.reminder_channel
    if payload.auto_reminder_enabled is not None:
        ps.auto_reminder_enabled = payload.auto_reminder_enabled
    if payload.reminder_days_before is not None:
        ps.reminder_days_before = payload.reminder_days_before
    if payload.reminder_template is not None:
        ps.reminder_template = payload.reminder_template.strip()

    db.commit()
    db.refresh(owner)
    db.refresh(ps)
    return _serialize_settings(owner, ps)


@router.post("/change-password", status_code=status.HTTP_200_OK)
def change_password(
    payload: ChangePasswordRequest,
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, owner.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )
    owner.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "Password updated successfully"}
