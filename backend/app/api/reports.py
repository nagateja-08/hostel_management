from __future__ import annotations

import csv
import io

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_owner
from app.core.database import get_db
from app.models.models import Owner, Payment, Room, Tenant
from app.schemas.schemas import (
    MonthlyReportRow,
    PaymentMethodReportRow,
    PaymentOut,
    PendingRentItem,
    ReportsResponse,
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

router = APIRouter(prefix="/reports", tags=["reports"])

METHOD_LABELS = {
    "upi": "UPI",
    "cash": "Cash",
    "bank_transfer": "Bank Transfer",
}


def _build_reports(
    db: Session,
    owner_id: int,
    selected_month: str,
    tenant_id: int | None = None,
) -> ReportsResponse:
    months = recent_months(max(selected_month, current_billing_month()), 6)
    monthly_report: list[MonthlyReportRow] = []
    selected_rows: list[dict] = []

    for bm in months:
        rows = compute_month_tenant_rows(db, owner_id, bm)
        if bm == selected_month:
            selected_rows = rows
        exp = sum((r["expected_amount"] for r in rows), ZERO)
        col = sum((r["amount_paid"] for r in rows), ZERO)
        out = sum((r["outstanding_balance"] for r in rows), ZERO)
        rate = round(float(col / exp * 100), 1) if exp > ZERO else 0.0
        paid_c = sum(1 for r in rows if r["bucket"] == "Paid")
        part_c = sum(1 for r in rows if r["bucket"] == "Partially Paid")
        pend_c = sum(1 for r in rows if r["bucket"] == "Pending")
        monthly_report.append(
            MonthlyReportRow(
                billing_month=bm,
                month_label=format_month_label(bm),
                active_residents=len(rows),
                expected_rent=to_float(exp),
                collected_rent=to_float(col),
                outstanding_rent=to_float(out),
                collection_rate=rate,
                paid_count=paid_c,
                partial_count=part_c,
                pending_count=pend_c,
            )
        )

    if not selected_rows:
        selected_rows = compute_month_tenant_rows(db, owner_id, selected_month)

    outstanding_items = [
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
        for r in selected_rows
        if r["outstanding_balance"] > ZERO
    ]
    outstanding_items.sort(key=lambda x: (-x.overdue_days, -x.outstanding_balance))

    # Payment method distribution for selected_month (confirmed payments)
    month_confirmed = db.scalars(
        select(Payment).where(
            Payment.owner_id == owner_id,
            Payment.billing_month == selected_month,
            Payment.status == "confirmed",
        )
    ).all()
    method_totals: dict[str, tuple[int, any]] = {
        "upi": [0, ZERO],
        "cash": [0, ZERO],
        "bank_transfer": [0, ZERO],
    }
    grand_method_total = ZERO
    for p in month_confirmed:
        entry = method_totals.setdefault(p.payment_method, [0, ZERO])
        entry[0] += 1
        amt = to_decimal(p.amount)
        entry[1] += amt
        grand_method_total += amt

    payment_methods = []
    for key in ("upi", "cash", "bank_transfer"):
        cnt, amt_dec = method_totals[key]
        share = round(float(amt_dec / grand_method_total * 100), 1) if grand_method_total > ZERO else 0.0
        payment_methods.append(
            PaymentMethodReportRow(
                payment_method=key,
                label=METHOD_LABELS[key],
                transaction_count=cnt,
                total_amount=to_float(amt_dec),
                share_percentage=share,
            )
        )

    # Tenant payment history
    history_q = select(Payment).where(Payment.owner_id == owner_id)
    if tenant_id is not None:
        history_q = history_q.where(Payment.tenant_id == tenant_id)
    history_rows = db.scalars(
        history_q.order_by(Payment.payment_date.desc(), Payment.id.desc()).limit(100)
    ).all()

    tenants_by_id = {
        t.id: t for t in db.scalars(select(Tenant).where(Tenant.owner_id == owner_id)).all()
    }
    rooms_by_id = {
        r.id: r for r in db.scalars(select(Room).where(Room.owner_id == owner_id)).all()
    }
    tenant_history = [
        PaymentOut(
            **serialize_payment(
                p,
                tenants_by_id.get(p.tenant_id),
                rooms_by_id[p.room_id].room_number if p.room_id and p.room_id in rooms_by_id else "-",
            )
        )
        for p in history_rows
    ]

    return ReportsResponse(
        selected_month=selected_month,
        monthly_report=monthly_report,
        outstanding_report=outstanding_items,
        payment_methods=payment_methods,
        tenant_history=tenant_history,
    )


@router.get("", response_model=ReportsResponse)
def get_reports(
    month: str = Query(default=""),
    tenant_id: int | None = Query(default=None),
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    selected_month = month.strip() or current_billing_month()
    return _build_reports(db, owner.id, selected_month, tenant_id)


@router.get("/export")
def export_report_csv(
    report_type: str = Query(default="monthly"),
    month: str = Query(default=""),
    tenant_id: int | None = Query(default=None),
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    selected_month = month.strip() or current_billing_month()
    data = _build_reports(db, owner.id, selected_month, tenant_id)

    buf = io.StringIO()
    writer = csv.writer(buf)

    if report_type == "outstanding":
        writer.writerow(
            [
                "Tenant",
                "Phone",
                "Room",
                "Month",
                "Monthly Rent (INR)",
                "Amount Paid (INR)",
                "Outstanding (INR)",
                "Due Date",
                "Overdue Days",
                "Status",
            ]
        )
        for item in data.outstanding_report:
            writer.writerow(
                [
                    item.tenant_name,
                    item.phone,
                    item.room_number,
                    item.billing_month,
                    f"{item.monthly_rent:.2f}",
                    f"{item.amount_paid:.2f}",
                    f"{item.outstanding_balance:.2f}",
                    item.due_date.isoformat(),
                    item.overdue_days,
                    item.status,
                ]
            )
        filename = f"pg_paytrack_outstanding_{selected_month}.csv"
    elif report_type == "methods":
        writer.writerow(["Payment Method", "Transactions", "Total Amount (INR)", "Share (%)"])
        for m in data.payment_methods:
            writer.writerow([m.label, m.transaction_count, f"{m.total_amount:.2f}", f"{m.share_percentage:.1f}"])
        filename = f"pg_paytrack_methods_{selected_month}.csv"
    elif report_type == "history":
        writer.writerow(
            [
                "Payment Date",
                "Tenant",
                "Room",
                "Billing Month",
                "Amount (INR)",
                "Method",
                "Reference",
                "Status",
            ]
        )
        for p in data.tenant_history:
            writer.writerow(
                [
                    p.payment_date.isoformat(),
                    p.tenant_name,
                    p.room_number,
                    p.billing_month,
                    f"{p.amount:.2f}",
                    METHOD_LABELS.get(p.payment_method, p.payment_method),
                    p.transaction_reference or "-",
                    p.status,
                ]
            )
        filename = f"pg_paytrack_tenant_history.csv"
    else:
        writer.writerow(
            [
                "Billing Month",
                "Active Residents",
                "Expected Rent (INR)",
                "Collected Rent (INR)",
                "Outstanding (INR)",
                "Collection Rate (%)",
                "Paid Count",
                "Partial Count",
                "Pending Count",
            ]
        )
        for row in data.monthly_report:
            writer.writerow(
                [
                    row.billing_month,
                    row.active_residents,
                    f"{row.expected_rent:.2f}",
                    f"{row.collected_rent:.2f}",
                    f"{row.outstanding_rent:.2f}",
                    f"{row.collection_rate:.1f}",
                    row.paid_count,
                    row.partial_count,
                    row.pending_count,
                ]
            )
        filename = f"pg_paytrack_monthly_collection_{selected_month}.csv"

    csv_bytes = ("\ufeff" + buf.getvalue()).encode("utf-8")
    return StreamingResponse(
        io.BytesIO(csv_bytes),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )
