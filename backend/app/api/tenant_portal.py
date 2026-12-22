from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.auth import serialize_tenant_portal_user
from app.api.deps import get_current_tenant
from app.core.database import get_db
from app.core.security import hash_password, verify_password
from app.models.models import (
    Owner,
    Payment,
    PropertySettings,
    ReminderLog,
    RentObligation,
    Room,
    Tenant,
)
from app.schemas.schemas import (
    ChangePasswordRequest,
    PaymentOut,
    ReminderOut,
    TenantMonthlyLedgerItem,
    TenantPaymentSubmit,
    TenantPortalDashboard,
    TenantRoomSummary,
)
from app.services.ledger import (
    ZERO,
    compute_month_tenant_rows,
    current_billing_month,
    ensure_obligation,
    format_month_label,
    serialize_payment,
    shift_month,
    to_decimal,
    to_float,
)

router = APIRouter(prefix="/tenant", tags=["tenant-portal"])


@router.get("/dashboard", response_model=TenantPortalDashboard)
def get_tenant_dashboard(
    tenant: Tenant = Depends(get_current_tenant),
    db: Session = Depends(get_db),
):
    cur_month = current_billing_month()
    owner = db.scalar(select(Owner).where(Owner.id == tenant.owner_id))
    ps = db.scalar(select(PropertySettings).where(PropertySettings.owner_id == tenant.owner_id))

    if tenant.status == "active":
        join_ym = tenant.joining_date.strftime("%Y-%m")
        ym = max(join_ym, shift_month(cur_month, -5))
        while ym <= cur_month:
            ensure_obligation(db, tenant.owner_id, tenant, ym)
            ym = shift_month(ym, 1)
        db.commit()

    # Use shared ledger logic for current month
    month_rows = compute_month_tenant_rows(db, tenant.owner_id, cur_month)
    cur_row = next((r for r in month_rows if r["tenant"].id == tenant.id), None)

    room_obj = (
        db.scalar(select(Room).where(Room.id == tenant.room_id))
        if tenant.room_id is not None
        else None
    )
    room_summary: TenantRoomSummary | None = None
    room_number = "-"
    if room_obj:
        room_number = room_obj.room_number
        occupied_beds = len(
            db.scalars(
                select(Tenant).where(
                    Tenant.owner_id == tenant.owner_id,
                    Tenant.room_id == room_obj.id,
                    Tenant.status == "active",
                )
            ).all()
        )
        room_summary = TenantRoomSummary(
            room_number=room_obj.room_number,
            floor=room_obj.floor,
            room_type=room_obj.room_type,
            capacity=room_obj.capacity,
            occupied_beds=occupied_beds,
            amenities=room_obj.amenities,
        )

    obligations = db.scalars(
        select(RentObligation)
        .where(RentObligation.tenant_id == tenant.id, RentObligation.owner_id == tenant.owner_id)
        .order_by(RentObligation.billing_month.desc())
    ).all()
    payments = db.scalars(
        select(Payment)
        .where(Payment.tenant_id == tenant.id, Payment.owner_id == tenant.owner_id)
        .order_by(Payment.payment_date.desc(), Payment.id.desc())
    ).all()

    paid_by_month = {}
    total_paid_all = ZERO
    awaiting_count = 0
    for p in payments:
        if p.status == "confirmed":
            amt = to_decimal(p.amount)
            paid_by_month[p.billing_month] = paid_by_month.get(p.billing_month, ZERO) + amt
            total_paid_all += amt
        elif p.status == "pending_verification":
            awaiting_count += 1

    today = date.today()
    monthly_ledger: list[TenantMonthlyLedgerItem] = []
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
        monthly_ledger.append(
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

    rooms_by_id = {
        r.id: r
        for r in db.scalars(select(Room).where(Room.owner_id == tenant.owner_id)).all()
    }
    serialized_payments = [
        PaymentOut(
            **serialize_payment(
                p,
                tenant,
                rooms_by_id[p.room_id].room_number
                if p.room_id and p.room_id in rooms_by_id
                else room_number,
            )
        )
        for p in payments
    ]

    reminders = db.scalars(
        select(ReminderLog)
        .where(ReminderLog.tenant_id == tenant.id, ReminderLog.owner_id == tenant.owner_id)
        .order_by(ReminderLog.sent_at.desc())
        .limit(10)
    ).all()
    serialized_reminders = [
        ReminderOut(
            id=rem.id,
            tenant_id=rem.tenant_id,
            billing_month=rem.billing_month,
            channel=rem.channel,
            message_text=rem.message_text,
            sent_at=rem.sent_at,
        )
        for rem in reminders
    ]

    if cur_row:
        cur_expected = to_float(cur_row["expected_amount"])
        cur_paid = to_float(cur_row["amount_paid"])
        cur_balance = to_float(cur_row["outstanding_balance"])
        cur_status = cur_row["status"] if tenant.status == "active" or cur_balance > 0 else "Inactive"
        cur_due = cur_row["due_date"]
        cur_overdue = cur_row["overdue_days"]
    else:
        cur_expected = to_float(tenant.monthly_rent) if tenant.status == "active" else 0.0
        cur_paid = 0.0
        cur_balance = 0.0
        cur_status = "Inactive" if tenant.status == "inactive" else "Pending"
        cur_due = None
        cur_overdue = 0

    return TenantPortalDashboard(
        tenant=serialize_tenant_portal_user(tenant, db),
        property_name=ps.property_name if ps else "PG Residency",
        property_address=ps.property_address if ps else "",
        owner_name=owner.full_name if owner else "PG Owner",
        owner_phone=ps.contact_phone if ps and ps.contact_phone else (owner.phone if owner else ""),
        upi_id=ps.upi_id if ps else "",
        monthly_rent=to_float(tenant.monthly_rent),
        security_deposit=to_float(tenant.security_deposit),
        joining_date=tenant.joining_date,
        rent_due_day=tenant.rent_due_day,
        emergency_contact=tenant.emergency_contact,
        room=room_summary,
        current_month=cur_month,
        current_month_label=format_month_label(cur_month),
        current_month_expected=cur_expected,
        current_month_paid=cur_paid,
        current_month_balance=cur_balance,
        current_payment_status=cur_status,
        due_date=cur_due,
        overdue_days=cur_overdue,
        total_paid_all_time=to_float(total_paid_all),
        awaiting_verification_count=awaiting_count,
        monthly_ledger=monthly_ledger,
        payments=serialized_payments,
        reminders=serialized_reminders,
    )


@router.post("/payments", response_model=PaymentOut, status_code=status.HTTP_201_CREATED)
def submit_tenant_payment(
    payload: TenantPaymentSubmit,
    tenant: Tenant = Depends(get_current_tenant),
    db: Session = Depends(get_db),
):
    room_number = "-"
    if tenant.room_id:
        room = db.scalar(select(Room).where(Room.id == tenant.room_id))
        if room:
            room_number = room.room_number

    ensure_obligation(db, tenant.owner_id, tenant, payload.billing_month)

    # Tenant submissions ALWAYS enter as pending_verification; only Admin can confirm credit!
    payment = Payment(
        owner_id=tenant.owner_id,
        tenant_id=tenant.id,
        room_id=tenant.room_id,
        room_number_snapshot=room_number,
        billing_month=payload.billing_month,
        amount=to_decimal(payload.amount),
        payment_date=payload.payment_date,
        payment_method=payload.payment_method,
        transaction_reference=payload.transaction_reference.strip(),
        status="pending_verification",
        confirmed_at=None,
        notes=payload.notes.strip() or "Submitted by resident via Tenant Portal",
    )
    db.add(payment)
    db.commit()
    db.refresh(payment)

    return PaymentOut(**serialize_payment(payment, tenant, room_number))


@router.post("/change-password", status_code=status.HTTP_200_OK)
def tenant_change_password(
    payload: ChangePasswordRequest,
    tenant: Tenant = Depends(get_current_tenant),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, tenant.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )
    tenant.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "Password updated successfully"}
