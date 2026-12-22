from __future__ import annotations

import calendar
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.models import (
    DEFAULT_REMINDER_TEMPLATE,
    Payment,
    PropertySettings,
    ReminderLog,
    RentObligation,
    Room,
    Tenant,
)

ZERO = Decimal("0.00")


def to_decimal(val: float | Decimal | int | None) -> Decimal:
    if val is None:
        return ZERO
    return Decimal(str(val)).quantize(Decimal("0.01"))


def to_float(val: Decimal | float | int | None) -> float:
    if val is None:
        return 0.0
    return float(Decimal(str(val)).quantize(Decimal("0.01")))


def format_inr(amount: Decimal | float | int) -> str:
    val = Decimal(str(amount)).quantize(Decimal("0.01"))
    whole = int(val)
    frac = val - whole
    s = str(abs(whole))
    if len(s) <= 3:
        grouped = s
    else:
        last3 = s[-3:]
        rest = s[:-3]
        parts = []
        while len(rest) > 2:
            parts.insert(0, rest[-2:])
            rest = rest[:-2]
        if rest:
            parts.insert(0, rest)
        grouped = ",".join(parts) + "," + last3
    prefix = "-₹" if val < 0 else "₹"
    if frac > 0:
        return f"{prefix}{grouped}{str(frac)[1:]}"
    return f"{prefix}{grouped}"


def current_billing_month(today: date | None = None) -> str:
    ref = today or date.today()
    return f"{ref.year:04d}-{ref.month:02d}"


def month_bounds(billing_month: str) -> tuple[date, date]:
    year_s, month_s = billing_month.split("-")
    year, month = int(year_s), int(month_s)
    last_day = calendar.monthrange(year, month)[1]
    return date(year, month, 1), date(year, month, last_day)


def format_month_label(billing_month: str) -> str:
    year_s, month_s = billing_month.split("-")
    dt = date(int(year_s), int(month_s), 1)
    return dt.strftime("%b %Y")


def shift_month(billing_month: str, delta_months: int) -> str:
    year_s, month_s = billing_month.split("-")
    total = int(year_s) * 12 + (int(month_s) - 1) + delta_months
    new_year = total // 12
    new_month = (total % 12) + 1
    return f"{new_year:04d}-{new_month:02d}"


def recent_months(end_month: str, count: int = 6) -> list[str]:
    return [shift_month(end_month, -(count - 1 - i)) for i in range(count)]


def compute_due_date(billing_month: str, rent_due_day: int) -> date:
    year_s, month_s = billing_month.split("-")
    year, month = int(year_s), int(month_s)
    last_day = calendar.monthrange(year, month)[1]
    clamped = max(1, min(rent_due_day, last_day))
    return date(year, month, clamped)


def tenant_applies_to_month(tenant: Tenant, billing_month: str, has_payment_or_obligation: bool) -> bool:
    month_start, month_end = month_bounds(billing_month)
    if has_payment_or_obligation:
        return True
    if tenant.joining_date > month_end:
        return False
    if tenant.status == "active":
        return True
    if tenant.vacating_date is not None and tenant.vacating_date >= month_start:
        return True
    return False


def ensure_obligation(
    db: Session,
    owner_id: int,
    tenant: Tenant,
    billing_month: str,
    commit: bool = False,
) -> RentObligation:
    existing = db.scalar(
        select(RentObligation).where(
            RentObligation.tenant_id == tenant.id,
            RentObligation.billing_month == billing_month,
        )
    )
    if existing:
        return existing

    obligation = RentObligation(
        owner_id=owner_id,
        tenant_id=tenant.id,
        billing_month=billing_month,
        expected_amount=to_decimal(tenant.monthly_rent),
        due_date=compute_due_date(billing_month, tenant.rent_due_day),
    )
    db.add(obligation)
    if commit:
        db.commit()
        db.refresh(obligation)
    else:
        db.flush()
    return obligation


def sync_month_obligations(db: Session, owner_id: int, billing_month: str) -> list[RentObligation]:
    tenants = db.scalars(select(Tenant).where(Tenant.owner_id == owner_id)).all()
    existing_obs = {
        ob.tenant_id: ob
        for ob in db.scalars(
            select(RentObligation).where(
                RentObligation.owner_id == owner_id,
                RentObligation.billing_month == billing_month,
            )
        ).all()
    }
    payment_tenant_ids = set(
        db.scalars(
            select(Payment.tenant_id).where(
                Payment.owner_id == owner_id,
                Payment.billing_month == billing_month,
            )
        ).all()
    )

    created = False
    result: list[RentObligation] = []
    for tenant in tenants:
        ob = existing_obs.get(tenant.id)
        if ob is not None:
            result.append(ob)
            continue
        if tenant_applies_to_month(tenant, billing_month, tenant.id in payment_tenant_ids):
            ob = RentObligation(
                owner_id=owner_id,
                tenant_id=tenant.id,
                billing_month=billing_month,
                expected_amount=to_decimal(tenant.monthly_rent),
                due_date=compute_due_date(billing_month, tenant.rent_due_day),
            )
            db.add(ob)
            result.append(ob)
            created = True

    if created:
        db.commit()
        for ob in result:
            db.refresh(ob)
    return result


def build_reminder_message(
    template: str | None,
    property_name: str,
    upi_id: str,
    tenant_name: str,
    room_number: str,
    billing_month: str,
    outstanding_amount: Decimal,
    due_date: date,
) -> str:
    raw = template or DEFAULT_REMINDER_TEMPLATE
    replacements = {
        "tenant_name": tenant_name,
        "room_number": room_number or "-",
        "room": room_number or "-",
        "month": format_month_label(billing_month),
        "outstanding_amount": format_inr(outstanding_amount),
        "amount": format_inr(outstanding_amount),
        "due_date": due_date.strftime("%d %b %Y"),
        "property_name": property_name or "PG PayTrack",
        "upi_id": upi_id or "property UPI",
    }
    output = raw
    for key, val in replacements.items():
        output = output.replace(f"{{{key}}}", val)
    return output


def compute_month_tenant_rows(
    db: Session,
    owner_id: int,
    billing_month: str,
    today: date | None = None,
) -> list[dict]:
    ref_today = today or date.today()
    obligations = sync_month_obligations(db, owner_id, billing_month)
    if not obligations:
        return []

    tenants_by_id = {
        t.id: t
        for t in db.scalars(select(Tenant).where(Tenant.owner_id == owner_id)).all()
    }
    rooms_by_id = {
        r.id: r
        for r in db.scalars(select(Room).where(Room.owner_id == owner_id)).all()
    }
    confirmed_payments = db.scalars(
        select(Payment).where(
            Payment.owner_id == owner_id,
            Payment.billing_month == billing_month,
            Payment.status == "confirmed",
        )
    ).all()
    paid_by_tenant: dict[int, Decimal] = {}
    for p in confirmed_payments:
        paid_by_tenant[p.tenant_id] = paid_by_tenant.get(p.tenant_id, ZERO) + to_decimal(p.amount)

    settings_row = db.scalar(select(PropertySettings).where(PropertySettings.owner_id == owner_id))
    property_name = settings_row.property_name if settings_row else "PG Residency"
    upi_id = settings_row.upi_id if settings_row else ""
    template = settings_row.reminder_template if settings_row else DEFAULT_REMINDER_TEMPLATE

    reminders = db.scalars(
        select(ReminderLog)
        .where(
            ReminderLog.owner_id == owner_id,
            ReminderLog.billing_month == billing_month,
        )
        .order_by(ReminderLog.sent_at.desc())
    ).all()
    last_reminder_by_tenant: dict[int, datetime] = {}
    for rem in reminders:
        if rem.tenant_id not in last_reminder_by_tenant:
            last_reminder_by_tenant[rem.tenant_id] = rem.sent_at

    rows: list[dict] = []
    for ob in obligations:
        tenant = tenants_by_id.get(ob.tenant_id)
        if not tenant:
            continue
        room = rooms_by_id.get(tenant.room_id) if tenant.room_id else None
        room_number = room.room_number if room else "-"
        expected = to_decimal(ob.expected_amount)
        paid = paid_by_tenant.get(tenant.id, ZERO)
        outstanding = max(ZERO, expected - paid)
        overdue_days = (
            (ref_today - ob.due_date).days
            if outstanding > ZERO and ref_today > ob.due_date
            else 0
        )

        if outstanding == ZERO:
            status = "Paid"
            bucket = "Paid"
        elif paid > ZERO:
            status = "Partially Paid"
            bucket = "Partially Paid"
        elif overdue_days > 0:
            status = "Overdue"
            bucket = "Pending"
        else:
            status = "Pending"
            bucket = "Pending"

        suggested_msg = build_reminder_message(
            template=template,
            property_name=property_name,
            upi_id=upi_id,
            tenant_name=tenant.full_name,
            room_number=room_number,
            billing_month=billing_month,
            outstanding_amount=outstanding,
            due_date=ob.due_date,
        )

        rows.append(
            {
                "tenant": tenant,
                "room": room,
                "room_number": room_number,
                "billing_month": billing_month,
                "month_label": format_month_label(billing_month),
                "expected_amount": expected,
                "amount_paid": paid,
                "outstanding_balance": outstanding,
                "due_date": ob.due_date,
                "overdue_days": overdue_days,
                "status": status,
                "bucket": bucket,
                "last_reminded_at": last_reminder_by_tenant.get(tenant.id),
                "suggested_message": suggested_msg,
            }
        )

    rows.sort(key=lambda r: (r["room_number"], r["tenant"].full_name))
    return rows


def serialize_payment(payment: Payment, tenant: Tenant | None, room_number: str) -> dict:
    return {
        "id": payment.id,
        "tenant_id": payment.tenant_id,
        "tenant_name": tenant.full_name if tenant else "Deleted Tenant",
        "tenant_phone": tenant.phone if tenant else "",
        "room_id": payment.room_id,
        "room_number": payment.room_number_snapshot or room_number or "-",
        "billing_month": payment.billing_month,
        "amount": to_float(payment.amount),
        "payment_date": payment.payment_date,
        "payment_method": payment.payment_method,
        "transaction_reference": payment.transaction_reference,
        "status": payment.status,
        "confirmed_at": payment.confirmed_at,
        "notes": payment.notes,
        "created_at": payment.created_at,
    }
