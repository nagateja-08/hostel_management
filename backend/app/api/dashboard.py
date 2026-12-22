from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_owner
from app.core.database import get_db
from app.models.models import Owner, Payment, Room, Tenant
from app.schemas.schemas import (
    DashboardSummary,
    MonthlyCollectionPoint,
    PaymentOut,
    PendingRentItem,
    StatusBreakdownItem,
)
from app.services.ledger import (
    ZERO,
    compute_month_tenant_rows,
    current_billing_month,
    format_month_label,
    recent_months,
    serialize_payment,
    to_decimal,
    to_float,
)

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard", response_model=DashboardSummary)
def get_dashboard(
    month: str = Query(default=""),
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    cur_month = current_billing_month()
    selected_month = month.strip() or cur_month

    selected_rows = compute_month_tenant_rows(db, owner.id, selected_month)
    expected_dec = sum((r["expected_amount"] for r in selected_rows), ZERO)
    collected_dec = sum((r["amount_paid"] for r in selected_rows), ZERO)
    outstanding_dec = sum((r["outstanding_balance"] for r in selected_rows), ZERO)
    collection_rate = (
        round(float(collected_dec / expected_dec * 100), 1)
        if expected_dec > ZERO
        else 0.0
    )

    rooms = db.scalars(select(Room).where(Room.owner_id == owner.id)).all()
    active_tenants_count = len(
        db.scalars(
            select(Tenant).where(Tenant.owner_id == owner.id, Tenant.status == "active")
        ).all()
    )
    total_beds = sum(r.capacity for r in rooms if r.manual_status != "maintenance")
    occupied_beds = active_tenants_count
    occupancy_rate = (
        round((occupied_beds / total_beds) * 100, 1) if total_beds > 0 else 0.0
    )

    # 6-month chart ending at selected_month (or current month if selected_month is older)
    chart_end = max(selected_month, cur_month)
    chart_months = recent_months(chart_end, 6)
    monthly_series: list[MonthlyCollectionPoint] = []
    for bm in chart_months:
        if bm == selected_month:
            m_rows = selected_rows
        else:
            m_rows = compute_month_tenant_rows(db, owner.id, bm)
        m_exp = sum((r["expected_amount"] for r in m_rows), ZERO)
        m_col = sum((r["amount_paid"] for r in m_rows), ZERO)
        m_out = sum((r["outstanding_balance"] for r in m_rows), ZERO)
        m_rate = round(float(m_col / m_exp * 100), 1) if m_exp > ZERO else 0.0
        monthly_series.append(
            MonthlyCollectionPoint(
                billing_month=bm,
                month_label=format_month_label(bm),
                expected_rent=to_float(m_exp),
                collected_rent=to_float(m_col),
                outstanding_rent=to_float(m_out),
                collection_rate=m_rate,
            )
        )

    # Payment status breakdown for selected_month
    total_residents = len(selected_rows)
    breakdown: list[StatusBreakdownItem] = []
    for bucket_name in ("Paid", "Partially Paid", "Pending"):
        b_rows = [r for r in selected_rows if r["bucket"] == bucket_name]
        b_amt = (
            sum((r["amount_paid"] for r in b_rows), ZERO)
            if bucket_name == "Paid"
            else sum((r["outstanding_balance"] for r in b_rows), ZERO)
        )
        pct = round((len(b_rows) / total_residents) * 100, 1) if total_residents > 0 else 0.0
        breakdown.append(
            StatusBreakdownItem(
                status=bucket_name,
                count=len(b_rows),
                amount=to_float(b_amt),
                percentage=pct,
            )
        )

    overdue_tenants_count = sum(1 for r in selected_rows if r["overdue_days"] > 0)

    # Recent transactions
    recent_payments = db.scalars(
        select(Payment)
        .where(Payment.owner_id == owner.id)
        .order_by(Payment.payment_date.desc(), Payment.id.desc())
        .limit(6)
    ).all()
    tenants_by_id = {
        t.id: t for t in db.scalars(select(Tenant).where(Tenant.owner_id == owner.id)).all()
    }
    rooms_by_id = {r.id: r for r in rooms}
    recent_txs = [
        PaymentOut(
            **serialize_payment(
                p,
                tenants_by_id.get(p.tenant_id),
                rooms_by_id[p.room_id].room_number if p.room_id and p.room_id in rooms_by_id else "-",
            )
        )
        for p in recent_payments
    ]

    pending_verif_count = len(
        db.scalars(
            select(Payment).where(
                Payment.owner_id == owner.id,
                Payment.status == "pending_verification",
            )
        ).all()
    )

    # Pending rent items for selected month (sorted by overdue days & balance)
    pending_rows = [r for r in selected_rows if r["outstanding_balance"] > ZERO]
    pending_rows.sort(key=lambda r: (-r["overdue_days"], -float(r["outstanding_balance"])))
    pending_items = [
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
        for r in pending_rows[:6]
    ]

    return DashboardSummary(
        selected_month=selected_month,
        selected_month_label=format_month_label(selected_month),
        expected_rent=to_float(expected_dec),
        collected_rent=to_float(collected_dec),
        outstanding_rent=to_float(outstanding_dec),
        collection_rate=collection_rate,
        active_tenants=active_tenants_count,
        total_beds=total_beds,
        occupied_beds=occupied_beds,
        occupancy_rate=occupancy_rate,
        pending_verification_count=pending_verif_count,
        overdue_tenants_count=overdue_tenants_count,
        monthly_series=monthly_series,
        status_breakdown=breakdown,
        recent_transactions=recent_txs,
        pending_rent_items=pending_items,
    )


@router.get("/notifications")
def get_notifications(
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    cur_month = current_billing_month()
    rows = compute_month_tenant_rows(db, owner.id, cur_month)
    overdue_rows = [r for r in rows if r["overdue_days"] > 0]
    pending_verif = db.scalars(
        select(Payment)
        .where(Payment.owner_id == owner.id, Payment.status == "pending_verification")
        .order_by(Payment.payment_date.desc())
    ).all()
    tenants_by_id = {
        t.id: t for t in db.scalars(select(Tenant).where(Tenant.owner_id == owner.id)).all()
    }

    alerts: list[dict] = []
    for p in pending_verif:
        t = tenants_by_id.get(p.tenant_id)
        alerts.append(
            {
                "id": f"verif-{p.id}",
                "type": "verification",
                "title": f"Confirm UPI payment from {t.full_name if t else 'Resident'}",
                "detail": f"₹{to_float(p.amount):,.0f} • Ref {p.transaction_reference or 'N/A'}",
                "route": "/payments",
            }
        )
    for r in sorted(overdue_rows, key=lambda x: -x["overdue_days"])[:5]:
        alerts.append(
            {
                "id": f"overdue-{r['tenant'].id}",
                "type": "overdue",
                "title": f"{r['tenant'].full_name} (Room {r['room_number']}) overdue",
                "detail": f"₹{to_float(r['outstanding_balance']):,.0f} overdue by {r['overdue_days']} days",
                "route": "/pending-rent",
            }
        )

    return {"count": len(alerts), "items": alerts}
