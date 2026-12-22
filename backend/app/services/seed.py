from __future__ import annotations

import calendar
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.models import (
    DEFAULT_REMINDER_TEMPLATE,
    Owner,
    Payment,
    PropertySettings,
    ReminderLog,
    RentObligation,
    Room,
    Tenant,
)
from app.services.ledger import compute_due_date, current_billing_month, shift_month


def _safe_day(billing_month: str, day: int) -> date:
    y_s, m_s = billing_month.split("-")
    y, m = int(y_s), int(m_s)
    last = calendar.monthrange(y, m)[1]
    return date(y, m, max(1, min(day, last)))


def seed_demo_data_if_empty(db: Session) -> None:
    existing_count = db.scalar(select(func.count(Owner.id))) or 0
    if existing_count > 0:
        return

    today = date.today()
    m0 = current_billing_month(today)
    months = [shift_month(m0, -i) for i in range(5, -1, -1)]  # oldest .. current

    owner = Owner(
        full_name="Rajesh Kulkarni",
        email="rajesh@srisairesidency.in",
        phone="9845012345",
        password_hash=hash_password("PayTrack@2026"),
    )
    db.add(owner)
    db.flush()

    settings = PropertySettings(
        owner_id=owner.id,
        property_name="Sri Sai Residency PG",
        property_address="14th Main, HSR Layout Sector 2, Bengaluru 560102",
        contact_phone="9845012345",
        upi_id="srisairesidency@okicici",
        default_monthly_rent=Decimal("8500.00"),
        default_security_deposit=Decimal("15000.00"),
        default_due_day=5,
        grace_period_days=3,
        reminder_channel="whatsapp",
        auto_reminder_enabled=True,
        reminder_days_before=2,
        reminder_template=DEFAULT_REMINDER_TEMPLATE,
    )
    db.add(settings)

    room_specs = [
        ("101", "1st Floor", "Single", 1, Decimal("12500.00"), "Attached Bath, AC, Wi-Fi, Wardrobe", "active"),
        ("102", "1st Floor", "Double Sharing", 2, Decimal("8500.00"), "Attached Bath, Wi-Fi, Study Desk", "active"),
        ("103", "1st Floor", "Double Sharing", 2, Decimal("8000.00"), "Balcony, Wi-Fi, Cupboard", "active"),
        ("104", "1st Floor", "Triple Sharing", 3, Decimal("7500.00"), "Wi-Fi, Geyser, Locker", "active"),
        ("201", "2nd Floor", "Single", 1, Decimal("12000.00"), "Attached Bath, Wi-Fi, Wardrobe", "active"),
        ("202", "2nd Floor", "Double Sharing", 2, Decimal("8500.00"), "Attached Bath, Wi-Fi, Balcony", "active"),
        ("203", "2nd Floor", "Double Sharing", 2, Decimal("8000.00"), "Wi-Fi, Cupboard, Geyser", "active"),
        ("204", "2nd Floor", "Triple Sharing", 3, Decimal("7500.00"), "Wi-Fi, Locker, Study Table", "active"),
        ("301", "3rd Floor", "Double Sharing", 2, Decimal("9000.00"), "Corner Ventilation, Attached Bath, Wi-Fi", "active"),
        ("302", "3rd Floor", "Double Sharing", 2, Decimal("8500.00"), "Attached Bath, Wi-Fi", "maintenance"),
    ]
    rooms_by_num: dict[str, Room] = {}
    for num, floor, rtype, cap, rent, amenities, m_status in room_specs:
        r = Room(
            owner_id=owner.id,
            room_number=num,
            floor=floor,
            room_type=rtype,
            capacity=cap,
            monthly_rent=rent,
            amenities=amenities,
            manual_status=m_status,
        )
        db.add(r)
        rooms_by_num[num] = r
    db.flush()

    # Joining dates anchored safely in past months
    m_minus_6 = shift_month(m0, -6)
    m_minus_5 = months[0]
    m_minus_4 = months[1]
    m_minus_3 = months[2]
    m_minus_2 = months[3]
    m_minus_1 = months[4]

    # (name, phone, email, room_num, rent, deposit, join_date, due_day, status, vacate_date, scenario)
    tenant_specs = [
        ("Aarav Sharma", "9880112233", "aarav.sharma@gmail.com", "101", Decimal("12500.00"), Decimal("25000.00"), _safe_day(m_minus_6, 3), 5, "active", None, "paid_full"),
        ("Rohan Deshmukh", "9845223344", "rohan.d@outlook.com", "102", Decimal("8500.00"), Decimal("15000.00"), _safe_day(m_minus_6, 10), 5, "active", None, "paid_full"),
        ("Karthik Nair", "9740334455", "karthik.nair@gmail.com", "102", Decimal("8500.00"), Decimal("15000.00"), _safe_day(m_minus_5, 2), 5, "active", None, "partial_5k_of_8500"),
        ("Siddharth Verma", "9900445566", "siddharth.v@gmail.com", "103", Decimal("8000.00"), Decimal("15000.00"), _safe_day(m_minus_6, 1), 5, "active", None, "paid_split_5k_3k"),
        ("Pranav Kulkarni", "9611556677", "pranav.k@gmail.com", "103", Decimal("8000.00"), Decimal("15000.00"), _safe_day(m_minus_4, 4), 5, "active", None, "partial_5k_of_8k"),
        ("Vikram Reddy", "9886667788", "vikram.reddy@yahoo.com", "104", Decimal("7500.00"), Decimal("12000.00"), _safe_day(m_minus_6, 8), 5, "active", None, "paid_full"),
        ("Deepak Gupta", "9739778899", "deepak.gupta@gmail.com", "104", Decimal("7500.00"), Decimal("12000.00"), _safe_day(m_minus_3, 6), 5, "active", None, "overdue_unpaid"),
        ("Manish Tiwari", "9980889900", "manish.tiwari@gmail.com", "104", Decimal("7500.00"), Decimal("12000.00"), _safe_day(m_minus_2, 1), 5, "active", None, "paid_full"),
        ("Aditya Menon", "9845990011", "aditya.menon@gmail.com", "201", Decimal("12000.00"), Decimal("20000.00"), _safe_day(m_minus_5, 5), 5, "active", None, "paid_full"),
        ("Harsh Patel", "9916102030", "harsh.patel@gmail.com", "202", Decimal("8500.00"), Decimal("15000.00"), _safe_day(m_minus_6, 12), 5, "active", None, "overdue_unpaid"),
        ("Shubham Mishra", "9741203040", "shubham.m@gmail.com", "202", Decimal("8500.00"), Decimal("15000.00"), _safe_day(m_minus_4, 9), 5, "active", None, "paid_full"),
        ("Nikhil Rao", "9632304050", "nikhil.rao@gmail.com", "203", Decimal("8000.00"), Decimal("15000.00"), _safe_day(m_minus_3, 2), 5, "active", None, "pending_with_unverified_upi"),
        ("Suresh Babu", "9880405060", "suresh.babu@gmail.com", "204", Decimal("7500.00"), Decimal("12000.00"), _safe_day(m_minus_6, 15), 5, "active", None, "paid_full"),
        ("Varun Hegde", "9902506070", "varun.hegde@gmail.com", "204", Decimal("7500.00"), Decimal("12000.00"), _safe_day(m_minus_2, 10), 25, "active", None, "pending_upcoming"),
        ("Anirudh Joshi", "9844607080", "anirudh.j@gmail.com", "301", Decimal("9000.00"), Decimal("18000.00"), _safe_day(m_minus_1, 3), 5, "active", None, "partial_4500"),
        # Inactive historical residents
        ("Gaurav Saxena", "9742708090", "gaurav.s@gmail.com", "301", Decimal("9000.00"), Decimal("18000.00"), _safe_day(m_minus_6, 1), 5, "inactive", _safe_day(m_minus_2, 28), "inactive_settled"),
        ("Kunal Bhatia", "9886809010", "kunal.b@gmail.com", "203", Decimal("8000.00"), Decimal("15000.00"), _safe_day(m_minus_6, 5), 5, "inactive", _safe_day(m_minus_3, 29), "inactive_settled"),
    ]

    default_tenant_pw_hash = hash_password("Tenant@2026")
    tenants: list[tuple[Tenant, str, str]] = []
    for (
        name,
        phone,
        email,
        room_num,
        rent,
        deposit,
        j_date,
        due_day,
        t_status,
        v_date,
        scenario,
    ) in tenant_specs:
        t = Tenant(
            owner_id=owner.id,
            room_id=rooms_by_num[room_num].id if t_status == "active" else None,
            full_name=name,
            phone=phone,
            email=email,
            monthly_rent=rent,
            security_deposit=deposit,
            joining_date=j_date,
            vacating_date=v_date,
            rent_due_day=due_day,
            status=t_status,
            emergency_contact=f"Parent - 98450{phone[-5:]}",
            notes="Verified Aadhaar KYC at check-in." if t_status == "active" else "Vacated & security deposit settled.",
            password_hash=default_tenant_pw_hash,
            portal_active=t_status == "active",
        )
        db.add(t)
        tenants.append((t, scenario, room_num))
    db.flush()

    methods = ["upi", "upi", "bank_transfer", "cash", "upi"]
    utr_counter = 635410010000

    def add_payment(
        t: Tenant,
        r_num: str,
        b_month: str,
        amt: Decimal,
        p_date: date,
        method: str,
        ref: str,
        p_status: str = "confirmed",
        notes: str = "",
    ) -> None:
        confirmed_ts = (
            datetime(p_date.year, p_date.month, p_date.day, 14, 30, tzinfo=timezone.utc)
            if p_status == "confirmed"
            else None
        )
        db.add(
            Payment(
                owner_id=owner.id,
                tenant_id=t.id,
                room_id=t.room_id,
                room_number_snapshot=r_num,
                billing_month=b_month,
                amount=amt,
                payment_date=p_date,
                payment_method=method,
                transaction_reference=ref,
                status=p_status,
                confirmed_at=confirmed_ts,
                notes=notes,
            )
        )

    # Create obligations & payments across 6 months
    for idx, (t, scenario, r_num) in enumerate(tenants):
        for m_idx, bm in enumerate(months):
            bm_start = _safe_day(bm, 1)
            bm_end = _safe_day(bm, 31)
            if t.joining_date > bm_end:
                continue
            if t.status == "inactive" and t.vacating_date and t.vacating_date < bm_start:
                continue

            ob = RentObligation(
                owner_id=owner.id,
                tenant_id=t.id,
                billing_month=bm,
                expected_amount=t.monthly_rent,
                due_date=compute_due_date(bm, t.rent_due_day),
            )
            db.add(ob)

            is_current = bm == m0
            method = methods[(idx + m_idx) % len(methods)]
            utr_counter += 137

            if not is_current:
                # Historical months: realistic 94-100% collection with one prior-month partial/delayed
                if bm == m_minus_1 and scenario == "overdue_unpaid" and idx % 2 == 0:
                    # Leave ₹2,500 partial in prior month on one tenant for realism
                    add_payment(
                        t,
                        r_num,
                        bm,
                        t.monthly_rent - Decimal("2500.00"),
                        _safe_day(bm, 9),
                        "upi",
                        f"UPI/{utr_counter}",
                        "confirmed",
                        "Part payment received",
                    )
                else:
                    pay_day = min(t.rent_due_day + (idx % 4), 25)
                    ref = f"UPI/{utr_counter}" if method == "upi" else (f"IMPS/{utr_counter}" if method == "bank_transfer" else "")
                    add_payment(
                        t,
                        r_num,
                        bm,
                        t.monthly_rent,
                        _safe_day(bm, pay_day),
                        method,
                        ref,
                        "confirmed",
                    )
            else:
                # Current month detailed scenarios
                if scenario == "paid_full":
                    pay_day = min(today.day, max(2, 3 + (idx % 5)))
                    ref = f"UPI/{utr_counter}" if method == "upi" else (f"NEFT/{utr_counter}" if method == "bank_transfer" else "")
                    add_payment(
                        t,
                        r_num,
                        bm,
                        t.monthly_rent,
                        _safe_day(bm, pay_day),
                        method,
                        ref,
                        "confirmed",
                    )
                elif scenario == "paid_split_5k_3k":
                    add_payment(
                        t,
                        r_num,
                        bm,
                        Decimal("5000.00"),
                        _safe_day(bm, min(today.day, 4)),
                        "upi",
                        f"UPI/{utr_counter}",
                        "confirmed",
                        "First installment",
                    )
                    add_payment(
                        t,
                        r_num,
                        bm,
                        Decimal("3000.00"),
                        _safe_day(bm, min(today.day, 11)),
                        "upi",
                        f"UPI/{utr_counter + 29}",
                        "confirmed",
                        "Balance settlement",
                    )
                elif scenario == "partial_5k_of_8k":
                    add_payment(
                        t,
                        r_num,
                        bm,
                        Decimal("5000.00"),
                        _safe_day(bm, min(today.day, 6)),
                        "upi",
                        f"UPI/{utr_counter}",
                        "confirmed",
                        "Paid ₹5,000, balance ₹3,000 promised by weekend",
                    )
                elif scenario == "partial_5k_of_8500":
                    add_payment(
                        t,
                        r_num,
                        bm,
                        Decimal("5000.00"),
                        _safe_day(bm, min(today.day, 7)),
                        "cash",
                        "",
                        "confirmed",
                        "Cash advance received",
                    )
                elif scenario == "partial_4500":
                    add_payment(
                        t,
                        r_num,
                        bm,
                        Decimal("4500.00"),
                        _safe_day(bm, min(today.day, 8)),
                        "bank_transfer",
                        f"IMPS/{utr_counter}",
                        "confirmed",
                        "Half month settlement",
                    )
                elif scenario == "pending_with_unverified_upi":
                    # Tenant submitted a UTR ref, awaiting owner confirmation in bank app!
                    add_payment(
                        t,
                        r_num,
                        bm,
                        t.monthly_rent,
                        _safe_day(bm, min(today.day, 14)),
                        "upi",
                        f"UPI/{utr_counter}",
                        "pending_verification",
                        "Resident shared UTR ref — confirm credit in ICICI statement",
                    )
                elif scenario == "overdue_unpaid":
                    pass
                elif scenario == "pending_upcoming":
                    pass

    # Add one extra pending_verification partial entry from Harsh Patel so owner sees 2 awaiting confirmation
    harsh, _, harsh_rnum = next(
        (t, sc, r_num) for t, sc, r_num in tenants if t.full_name == "Harsh Patel"
    )
    add_payment(
        harsh,
        harsh_rnum,
        m0,
        Decimal("4000.00"),
        today - timedelta(days=1),
        "upi",
        "UPI/635499812340",
        "pending_verification",
        "Resident texted screenshot — verify bank credit before confirming",
    )

    # Seed realistic WhatsApp reminder logs
    db.add(
        ReminderLog(
            owner_id=owner.id,
            tenant_id=tenants[4][0].id,  # Pranav Kulkarni
            billing_month=m0,
            channel="whatsapp",
            message_text=(
                f"Hi Pranav Kulkarni, gentle reminder from Sri Sai Residency PG: your remaining rent "
                f"of ₹3,000 for Room 103 ({m0}) is due. Please pay via UPI (srisairesidency@okicici)."
            ),
            sent_at=datetime.now(timezone.utc) - timedelta(days=2, hours=3),
        )
    )
    db.add(
        ReminderLog(
            owner_id=owner.id,
            tenant_id=tenants[6][0].id,  # Deepak Gupta
            billing_month=m0,
            channel="whatsapp",
            message_text=(
                f"Hi Deepak Gupta, gentle reminder from Sri Sai Residency PG: your rent of ₹7,500 "
                f"for Room 104 ({m0}) is overdue. Please settle via UPI (srisairesidency@okicici)."
            ),
            sent_at=datetime.now(timezone.utc) - timedelta(hours=18),
        )
    )

    db.commit()


def backfill_tenant_portal_passwords(db: Session) -> None:
    """Ensure existing tenants in upgraded DBs get a default portal password if missing."""
    tenants_missing_pw = db.scalars(
        select(Tenant).where(Tenant.password_hash == "")
    ).all()
    if not tenants_missing_pw:
        return
    default_hash = hash_password("Tenant@2026")
    for t in tenants_missing_pw:
        t.password_hash = default_hash
        t.portal_active = t.status == "active"
    db.commit()
