from __future__ import annotations

import csv
import io
from datetime import date, datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_owner
from app.core.database import get_db
from app.models.models import Owner, Payment, ReminderLog, Room, Tenant
from app.schemas.schemas import (
    PaymentConfirmRequest,
    PaymentCreate,
    PaymentOut,
    PaymentsListResponse,
    PendingRentItem,
    PendingRentSummary,
    ReminderCreateRequest,
    ReminderOut,
)
from app.services.ledger import (
    ZERO,
    compute_month_tenant_rows,
    current_billing_month,
    ensure_obligation,
    recent_months,
    serialize_payment,
    to_decimal,
    to_float,
)

router = APIRouter(tags=["payments"])


def _query_filtered_payments(
    db: Session,
    owner_id: int,
    search: str = "",
    payment_method: str = "all",
    status_filter: str = "all",
    billing_month: str = "",
    start_date: date | None = None,
    end_date: date | None = None,
) -> tuple[list[PaymentOut], float, float, int]:
    payments = db.scalars(
        select(Payment)
        .where(Payment.owner_id == owner_id)
        .order_by(Payment.payment_date.desc(), Payment.id.desc())
    ).all()
    tenants_by_id = {
        t.id: t for t in db.scalars(select(Tenant).where(Tenant.owner_id == owner_id)).all()
    }
    rooms_by_id = {
        r.id: r for r in db.scalars(select(Room).where(Room.owner_id == owner_id)).all()
    }

    cur_month = current_billing_month()
    q = search.strip().lower()

    total_collected_dec = ZERO
    this_month_dec = ZERO
    pending_verification_count = 0

    for p in payments:
        if p.status == "confirmed":
            total_collected_dec += to_decimal(p.amount)
            if p.billing_month == cur_month:
                this_month_dec += to_decimal(p.amount)
        elif p.status == "pending_verification":
            pending_verification_count += 1

    filtered: list[PaymentOut] = []
    for p in payments:
        if payment_method != "all" and p.payment_method != payment_method:
            continue
        if status_filter != "all" and p.status != status_filter:
            continue
        if billing_month and billing_month != "all" and p.billing_month != billing_month:
            continue
        if start_date and p.payment_date < start_date:
            continue
        if end_date and p.payment_date > end_date:
            continue

        t = tenants_by_id.get(p.tenant_id)
        r_num = (
            p.room_number_snapshot
            or (rooms_by_id[p.room_id].room_number if p.room_id and p.room_id in rooms_by_id else "-")
        )
        if q:
            hay = f"{t.full_name if t else ''} {r_num} {p.transaction_reference} {p.billing_month}".lower()
            if q not in hay:
                continue

        filtered.append(PaymentOut(**serialize_payment(p, t, r_num)))

    return (
        filtered,
        to_float(total_collected_dec),
        to_float(this_month_dec),
        pending_verification_count,
    )


@router.get("/payments", response_model=PaymentsListResponse)
def list_payments(
    search: str = Query(default=""),
    payment_method: str = Query(default="all"),
    status_filter: str = Query(default="all", alias="status"),
    billing_month: str = Query(default="all"),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    items, total_collected, this_month, pending_verif = _query_filtered_payments(
        db=db,
        owner_id=owner.id,
        search=search,
        payment_method=payment_method,
        status_filter=status_filter,
        billing_month=billing_month,
        start_date=start_date,
        end_date=end_date,
    )
    return PaymentsListResponse(
        items=items,
        total_collected=total_collected,
        collected_this_month=this_month,
        transaction_count=len(items),
        pending_verification_count=pending_verif,
    )


@router.get("/payments/export")
def export_payments_csv(
    search: str = Query(default=""),
    payment_method: str = Query(default="all"),
    status_filter: str = Query(default="all", alias="status"),
    billing_month: str = Query(default="all"),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    items, _, _, _ = _query_filtered_payments(
        db=db,
        owner_id=owner.id,
        search=search,
        payment_method=payment_method,
        status_filter=status_filter,
        billing_month=billing_month,
        start_date=start_date,
        end_date=end_date,
    )
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Payment ID",
            "Tenant Name",
            "Room",
            "Billing Month",
            "Amount (INR)",
            "Payment Date",
            "Method",
            "Transaction Reference",
            "Status",
            "Notes",
        ]
    )
    method_labels = {"upi": "UPI", "cash": "Cash", "bank_transfer": "Bank Transfer"}
    status_labels = {
        "confirmed": "Confirmed",
        "pending_verification": "Awaiting Confirmation",
        "failed": "Failed",
    }
    for item in items:
        writer.writerow(
            [
                item.id,
                item.tenant_name,
                item.room_number,
                item.billing_month,
                f"{item.amount:.2f}",
                item.payment_date.isoformat(),
                method_labels.get(item.payment_method, item.payment_method),
                item.transaction_reference or "-",
                status_labels.get(item.status, item.status),
                item.notes,
            ]
        )

    csv_bytes = ("\ufeff" + buf.getvalue()).encode("utf-8")
    return StreamingResponse(
        io.BytesIO(csv_bytes),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": "attachment; filename=pg_paytrack_payments.csv"},
    )


@router.post("/payments", response_model=PaymentOut, status_code=status.HTTP_201_CREATED)
def record_payment(
    payload: PaymentCreate,
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    tenant = db.scalar(
        select(Tenant).where(Tenant.id == payload.tenant_id, Tenant.owner_id == owner.id)
    )
    if not tenant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tenant not found")

    room_number = "-"
    if tenant.room_id:
        room = db.scalar(select(Room).where(Room.id == tenant.room_id))
        if room:
            room_number = room.room_number

    ensure_obligation(db, owner.id, tenant, payload.billing_month)

    # Strict rule: payments are ONLY confirmed when the PG owner explicitly confirms receipt.
    p_status = "confirmed" if payload.owner_confirmed else "pending_verification"
    confirmed_ts = datetime.now(timezone.utc) if payload.owner_confirmed else None

    payment = Payment(
        owner_id=owner.id,
        tenant_id=tenant.id,
        room_id=tenant.room_id,
        room_number_snapshot=room_number,
        billing_month=payload.billing_month,
        amount=to_decimal(payload.amount),
        payment_date=payload.payment_date,
        payment_method=payload.payment_method,
        transaction_reference=payload.transaction_reference.strip(),
        status=p_status,
        confirmed_at=confirmed_ts,
        notes=payload.notes.strip(),
    )
    db.add(payment)
    db.commit()
    db.refresh(payment)

    return PaymentOut(**serialize_payment(payment, tenant, room_number))


@router.patch("/payments/{payment_id}/confirm", response_model=PaymentOut)
def confirm_or_reject_payment(
    payment_id: int,
    payload: PaymentConfirmRequest,
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    payment = db.scalar(
        select(Payment).where(Payment.id == payment_id, Payment.owner_id == owner.id)
    )
    if not payment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment record not found")

    payment.status = payload.status
    if payload.status == "confirmed":
        payment.confirmed_at = datetime.now(timezone.utc)
    else:
        payment.confirmed_at = None

    if payload.transaction_reference is not None:
        payment.transaction_reference = payload.transaction_reference.strip()
    if payload.notes is not None:
        payment.notes = payload.notes.strip()

    db.commit()
    db.refresh(payment)

    tenant = db.scalar(select(Tenant).where(Tenant.id == payment.tenant_id))
    return PaymentOut(**serialize_payment(payment, tenant, payment.room_number_snapshot))


@router.delete("/payments/{payment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_payment(
    payment_id: int,
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    payment = db.scalar(
        select(Payment).where(Payment.id == payment_id, Payment.owner_id == owner.id)
    )
    if not payment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment record not found")
    db.delete(payment)
    db.commit()


@router.get("/pending-rent", response_model=PendingRentSummary)
def list_pending_rent(
    billing_month: str = Query(default=""),
    status_filter: str = Query(default="all", alias="status"),
    search: str = Query(default=""),
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    cur_month = current_billing_month()
    target_months = (
        recent_months(cur_month, 6)
        if billing_month == "all"
        else [billing_month or cur_month]
    )

    all_rows: list[dict] = []
    for bm in target_months:
        all_rows.extend(compute_month_tenant_rows(db, owner.id, bm))

    outstanding_rows = [r for r in all_rows if r["outstanding_balance"] > ZERO]

    total_outstanding = sum((r["outstanding_balance"] for r in outstanding_rows), ZERO)
    pending_count = sum(1 for r in outstanding_rows if r["bucket"] == "Pending")
    partial_count = sum(1 for r in outstanding_rows if r["bucket"] == "Partially Paid")
    overdue_count = sum(1 for r in outstanding_rows if r["overdue_days"] > 0)

    q = search.strip().lower()
    items: list[PendingRentItem] = []
    for r in outstanding_rows:
        if status_filter == "pending" and r["bucket"] != "Pending":
            continue
        if status_filter == "partially_paid" and r["bucket"] != "Partially Paid":
            continue
        if status_filter == "overdue" and r["overdue_days"] <= 0:
            continue
        if q:
            hay = f"{r['tenant'].full_name} {r['room_number']} {r['tenant'].phone} {r['month_label']}".lower()
            if q not in hay:
                continue

        items.append(
            PendingRentItem(
                tenant_id=r["tenant"].id,
                tenant_name=r["tenant"].full_name,
                phone=r["tenant"].phone,
                room_id=r["tenant"].room_id,
                room_number=r["room_number"],
                billing_month=r["billing_month"],
                month_label=r["month_label"],
                monthly_rent=to_float(r["expected_amount"]),
                amount_paid=to_float(r["amount_paid"]),
                outstanding_balance=to_float(r["outstanding_balance"]),
                due_date=r["due_date"],
                overdue_days=r["overdue_days"],
                status=r["status"],
                last_reminded_at=r["last_reminded_at"],
                suggested_message=r["suggested_message"],
            )
        )

    items.sort(key=lambda x: (-x.overdue_days, -x.outstanding_balance, x.room_number))
    return PendingRentSummary(
        items=items,
        total_outstanding=to_float(total_outstanding),
        pending_count=pending_count,
        partially_paid_count=partial_count,
        overdue_count=overdue_count,
    )


@router.post("/reminders", response_model=ReminderOut, status_code=status.HTTP_201_CREATED)
def log_reminder(
    payload: ReminderCreateRequest,
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    tenant = db.scalar(
        select(Tenant).where(Tenant.id == payload.tenant_id, Tenant.owner_id == owner.id)
    )
    if not tenant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tenant not found")

    log = ReminderLog(
        owner_id=owner.id,
        tenant_id=tenant.id,
        billing_month=payload.billing_month,
        channel=payload.channel,
        message_text=payload.message_text.strip(),
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return ReminderOut(
        id=log.id,
        tenant_id=log.tenant_id,
        billing_month=log.billing_month,
        channel=log.channel,
        message_text=log.message_text,
        sent_at=log.sent_at,
    )
