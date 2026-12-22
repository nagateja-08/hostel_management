from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_owner
from app.core.database import get_db
from app.core.security import hash_password
from app.models.models import Owner, Payment, RentObligation, Room, Tenant
from app.schemas.schemas import (
    TenantCreate,
    TenantDetailOut,
    TenantMonthlyLedgerItem,
    TenantOut,
    TenantUpdate,
)
from app.services.ledger import (
    ZERO,
    compute_due_date,
    compute_month_tenant_rows,
    current_billing_month,
    ensure_obligation,
    format_month_label,
    serialize_payment,
    shift_month,
    to_decimal,
    to_float,
)

router = APIRouter(prefix="/tenants", tags=["tenants"])


def _validate_room_assignment(
    db: Session,
    owner_id: int,
    room_id: int,
    exclude_tenant_id: int | None = None,
) -> Room:
    room = db.scalar(select(Room).where(Room.id == room_id, Room.owner_id == owner_id))
    if not room:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Selected room not found")
    if room.manual_status == "maintenance":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Room {room.room_number} is under maintenance",
        )
    active_occupants = db.scalars(
        select(Tenant).where(
            Tenant.owner_id == owner_id,
            Tenant.room_id == room.id,
            Tenant.status == "active",
        )
    ).all()
    occupied_count = sum(1 for t in active_occupants if t.id != exclude_tenant_id)
    if occupied_count >= room.capacity:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Room {room.room_number} is full ({room.capacity}/{room.capacity} beds occupied)",
        )
    return room


def _serialize_tenant_out(
    tenant: Tenant,
    room_number: str,
    cur_month: str,
    row_map: dict[int, dict],
) -> TenantOut:
    ledger_row = row_map.get(tenant.id)
    if ledger_row:
        expected = to_float(ledger_row["expected_amount"])
        paid = to_float(ledger_row["amount_paid"])
        balance = to_float(ledger_row["outstanding_balance"])
        p_status = ledger_row["status"] if tenant.status == "active" or balance > 0 else "Inactive"
        overdue_days = ledger_row["overdue_days"]
        due_date = ledger_row["due_date"]
    else:
        expected = to_float(tenant.monthly_rent) if tenant.status == "active" else 0.0
        paid = 0.0
        balance = 0.0
        p_status = "Inactive" if tenant.status == "inactive" else "Pending"
        overdue_days = 0
        due_date = None

    return TenantOut(
        id=tenant.id,
        full_name=tenant.full_name,
        phone=tenant.phone,
        email=tenant.email,
        room_id=tenant.room_id,
        room_number=room_number,
        monthly_rent=to_float(tenant.monthly_rent),
        security_deposit=to_float(tenant.security_deposit),
        joining_date=tenant.joining_date,
        vacating_date=tenant.vacating_date,
        rent_due_day=tenant.rent_due_day,
        status=tenant.status,
        emergency_contact=tenant.emergency_contact,
        notes=tenant.notes,
        portal_active=tenant.portal_active,
        current_month=cur_month,
        current_month_expected=expected,
        current_month_paid=paid,
        current_month_balance=balance,
        current_payment_status=p_status,
        overdue_days=overdue_days,
        due_date=due_date,
    )


@router.get("", response_model=list[TenantOut])
def list_tenants(
    search: str = Query(default=""),
    room_id: int | None = Query(default=None),
    status_filter: str = Query(default="all", alias="status"),
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    cur_month = current_billing_month()
    month_rows = compute_month_tenant_rows(db, owner.id, cur_month)
    row_map = {r["tenant"].id: r for r in month_rows}

    rooms_by_id = {
        r.id: r for r in db.scalars(select(Room).where(Room.owner_id == owner.id)).all()
    }
    tenants = db.scalars(
        select(Tenant).where(Tenant.owner_id == owner.id).order_by(Tenant.status, Tenant.full_name)
    ).all()

    q = search.strip().lower()
    output: list[TenantOut] = []
    for t in tenants:
        if status_filter in ("active", "inactive") and t.status != status_filter:
            continue
        if room_id is not None and t.room_id != room_id:
            continue
        room_num = rooms_by_id[t.room_id].room_number if t.room_id and t.room_id in rooms_by_id else "-"
        if q:
            hay = f"{t.full_name} {t.phone} {t.email} {room_num}".lower()
            if q not in hay:
                continue
        output.append(_serialize_tenant_out(t, room_num, cur_month, row_map))
    return output


@router.post("", response_model=TenantOut, status_code=status.HTTP_201_CREATED)
def create_tenant(
    payload: TenantCreate,
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    room = _validate_room_assignment(db, owner.id, payload.room_id)
    tenant = Tenant(
        owner_id=owner.id,
        room_id=room.id,
        full_name=payload.full_name.strip(),
        phone=payload.phone,
        email=payload.email.strip(),
        monthly_rent=to_decimal(payload.monthly_rent),
        security_deposit=to_decimal(payload.security_deposit),
        joining_date=payload.joining_date,
        rent_due_day=payload.rent_due_day,
        status="active",
        emergency_contact=payload.emergency_contact.strip(),
        notes=payload.notes.strip(),
        password_hash=hash_password(payload.portal_password or "Tenant@2026"),
        portal_active=payload.portal_active,
    )
    db.add(tenant)
    db.flush()

    cur_month = current_billing_month()
    if payload.joining_date.strftime("%Y-%m") <= cur_month:
        ensure_obligation(db, owner.id, tenant, cur_month)
    db.commit()
    db.refresh(tenant)

    row_map = {r["tenant"].id: r for r in compute_month_tenant_rows(db, owner.id, cur_month)}
    return _serialize_tenant_out(tenant, room.room_number, cur_month, row_map)


@router.get("/{tenant_id}", response_model=TenantDetailOut)
def get_tenant_detail(
    tenant_id: int,
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    tenant = db.scalar(
        select(Tenant).where(Tenant.id == tenant_id, Tenant.owner_id == owner.id)
    )
    if not tenant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tenant not found")

    cur_month = current_billing_month()
    # Ensure recent months from joining_date up to cur_month have obligations when active
    if tenant.status == "active":
        join_ym = tenant.joining_date.strftime("%Y-%m")
        ym = max(join_ym, shift_month(cur_month, -5))
        while ym <= cur_month:
            ensure_obligation(db, owner.id, tenant, ym)
            ym = shift_month(ym, 1)
        db.commit()

    row_map = {r["tenant"].id: r for r in compute_month_tenant_rows(db, owner.id, cur_month)}
    rooms_by_id = {
        r.id: r for r in db.scalars(select(Room).where(Room.owner_id == owner.id)).all()
    }
    room_num = rooms_by_id[tenant.room_id].room_number if tenant.room_id and tenant.room_id in rooms_by_id else "-"
    base_out = _serialize_tenant_out(tenant, room_num, cur_month, row_map)

    obligations = db.scalars(
        select(RentObligation)
        .where(RentObligation.tenant_id == tenant.id, RentObligation.owner_id == owner.id)
        .order_by(RentObligation.billing_month.desc())
    ).all()
    payments = db.scalars(
        select(Payment)
        .where(Payment.tenant_id == tenant.id, Payment.owner_id == owner.id)
        .order_by(Payment.payment_date.desc(), Payment.id.desc())
    ).all()

    paid_by_month: dict[str, any] = {}
    for p in payments:
        if p.status == "confirmed":
            paid_by_month[p.billing_month] = paid_by_month.get(p.billing_month, ZERO) + to_decimal(p.amount)

    today = date.today()
    ledger_items: list[TenantMonthlyLedgerItem] = []
    for ob in obligations:
        expected = to_decimal(ob.expected_amount)
        paid = paid_by_month.get(ob.billing_month, ZERO)
        balance = max(ZERO, expected - paid)
        overdue_days = (today - ob.due_date).days if balance > ZERO and today > ob.due_date else 0
        if balance == ZERO:
            l_status = "Paid"
        elif paid > ZERO:
            l_status = "Partially Paid"
        elif overdue_days > 0:
            l_status = "Overdue"
        else:
            l_status = "Pending"
        ledger_items.append(
            TenantMonthlyLedgerItem(
                billing_month=ob.billing_month,
                month_label=format_month_label(ob.billing_month),
                expected_amount=to_float(expected),
                amount_paid=to_float(paid),
                outstanding_balance=to_float(balance),
                due_date=ob.due_date,
                overdue_days=overdue_days,
                status=l_status,
            )
        )

    serialized_payments = [
        serialize_payment(
            p,
            tenant,
            rooms_by_id[p.room_id].room_number if p.room_id and p.room_id in rooms_by_id else room_num,
        )
        for p in payments
    ]

    return TenantDetailOut(
        **base_out.model_dump(),
        monthly_ledger=ledger_items,
        payments=serialized_payments,
    )


@router.put("/{tenant_id}", response_model=TenantOut)
def update_tenant(
    tenant_id: int,
    payload: TenantUpdate,
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    tenant = db.scalar(
        select(Tenant).where(Tenant.id == tenant_id, Tenant.owner_id == owner.id)
    )
    if not tenant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tenant not found")

    target_status = payload.status if payload.status is not None else tenant.status
    target_room_id = payload.room_id if payload.room_id is not None else tenant.room_id

    if target_status == "active":
        if target_room_id is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Active resident must be assigned to a room",
            )
        if target_room_id != tenant.room_id or tenant.status == "inactive":
            _validate_room_assignment(db, owner.id, target_room_id, exclude_tenant_id=tenant.id)
        tenant.room_id = target_room_id
        tenant.status = "active"
        tenant.vacating_date = None
    else:
        tenant.status = "inactive"
        tenant.room_id = None
        tenant.vacating_date = payload.vacating_date or tenant.vacating_date or date.today()

    if payload.full_name is not None:
        tenant.full_name = payload.full_name.strip()
    if payload.phone is not None:
        tenant.phone = payload.phone
    if payload.email is not None:
        tenant.email = payload.email.strip()
    if payload.monthly_rent is not None:
        tenant.monthly_rent = to_decimal(payload.monthly_rent)
    if payload.security_deposit is not None:
        tenant.security_deposit = to_decimal(payload.security_deposit)
    if payload.joining_date is not None:
        tenant.joining_date = payload.joining_date
    if payload.rent_due_day is not None:
        tenant.rent_due_day = payload.rent_due_day
    if payload.emergency_contact is not None:
        tenant.emergency_contact = payload.emergency_contact.strip()
    if payload.notes is not None:
        tenant.notes = payload.notes.strip()
    if payload.portal_password:
        tenant.password_hash = hash_password(payload.portal_password)
    if payload.portal_active is not None:
        tenant.portal_active = payload.portal_active

    # Keep current month's obligation synchronized with current rent / due day if modified
    cur_month = current_billing_month()
    cur_ob = db.scalar(
        select(RentObligation).where(
            RentObligation.tenant_id == tenant.id,
            RentObligation.billing_month == cur_month,
        )
    )
    if cur_ob is not None:
        cur_ob.expected_amount = to_decimal(tenant.monthly_rent)
        cur_ob.due_date = compute_due_date(cur_month, tenant.rent_due_day)
    elif tenant.status == "active" and tenant.joining_date.strftime("%Y-%m") <= cur_month:
        ensure_obligation(db, owner.id, tenant, cur_month)

    db.commit()
    db.refresh(tenant)

    room_num = "-"
    if tenant.room_id:
        r = db.scalar(select(Room).where(Room.id == tenant.room_id))
        if r:
            room_num = r.room_number
    row_map = {r["tenant"].id: r for r in compute_month_tenant_rows(db, owner.id, cur_month)}
    return _serialize_tenant_out(tenant, room_num, cur_month, row_map)


@router.delete("/{tenant_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_tenant(
    tenant_id: int,
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    tenant = db.scalar(
        select(Tenant).where(Tenant.id == tenant_id, Tenant.owner_id == owner.id)
    )
    if not tenant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tenant not found")
    db.delete(tenant)
    db.commit()
