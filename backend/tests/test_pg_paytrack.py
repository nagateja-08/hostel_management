from __future__ import annotations

import os
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

os.environ["ENVIRONMENT"] = "development"
os.environ["DEMO_SEED_ENABLED"] = "false"

from app.core.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.services.ledger import current_billing_month  # noqa: E402


@pytest.fixture()
def client(tmp_path):
    db_path = tmp_path / "test_paytrack.db"
    engine = create_engine(
        f"sqlite:///{db_path}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
    engine.dispose()


def _register_and_auth(client: TestClient, email: str = "owner@example.com") -> dict:
    res = client.post(
        "/api/auth/register",
        json={
            "full_name": "Anand Verma",
            "email": email,
            "phone": "9876543210",
            "password": "Password123",
            "property_name": "GreenView PG",
        },
    )
    assert res.status_code == 201, res.text
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_auth_flow_and_protection(client: TestClient):
    unauth = client.get("/api/dashboard")
    assert unauth.status_code == 401

    headers = _register_and_auth(client)
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["full_name"] == "Anand Verma"
    assert me.json()["property_name"] == "GreenView PG"

    dup = client.post(
        "/api/auth/register",
        json={
            "full_name": "Duplicate",
            "email": "owner@example.com",
            "phone": "9876543210",
            "password": "Password123",
        },
    )
    assert dup.status_code == 409

    login_bad = client.post(
        "/api/auth/login",
        json={"email": "owner@example.com", "password": "wrong"},
    )
    assert login_bad.status_code == 401


def test_room_occupancy_and_payment_calculation_logic(client: TestClient):
    headers = _register_and_auth(client)
    cur_month = current_billing_month()

    # 1. Create a double sharing room
    r_res = client.post(
        "/api/rooms",
        headers=headers,
        json={
            "room_number": "101",
            "floor": "1st Floor",
            "room_type": "Double Sharing",
            "capacity": 2,
            "monthly_rent": 8000,
            "amenities": "Wi-Fi, Attached Bath",
        },
    )
    assert r_res.status_code == 201, r_res.text
    room_id = r_res.json()["id"]

    # 2. Add tenant with ₹8,000 monthly rent and past due date to test overdue tracking too
    past_due_day = 1
    join_date = (date.today().replace(day=1) - timedelta(days=20)).isoformat()
    t_res = client.post(
        "/api/tenants",
        headers=headers,
        json={
            "full_name": "Rohan Kumar",
            "phone": "9845011223",
            "email": "rohan@example.com",
            "room_id": room_id,
            "monthly_rent": 8000,
            "security_deposit": 15000,
            "joining_date": join_date,
            "rent_due_day": past_due_day,
        },
    )
    assert t_res.status_code == 201, t_res.text
    tenant_id = t_res.json()["id"]
    assert t_res.json()["current_month_balance"] == 8000.0

    # Cannot delete occupied room
    del_room = client.delete(f"/api/rooms/{room_id}", headers=headers)
    assert del_room.status_code == 400

    # 3. Record first confirmed payment of ₹5,000 -> Remaining ₹3,000, Partially Paid
    p1 = client.post(
        "/api/payments",
        headers=headers,
        json={
            "tenant_id": tenant_id,
            "billing_month": cur_month,
            "amount": 5000,
            "payment_date": date.today().isoformat(),
            "payment_method": "upi",
            "transaction_reference": "UPI/111222333",
            "owner_confirmed": True,
        },
    )
    assert p1.status_code == 201, p1.text

    t_check1 = client.get(f"/api/tenants/{tenant_id}", headers=headers).json()
    assert t_check1["current_month_expected"] == 8000.0
    assert t_check1["current_month_paid"] == 5000.0
    assert t_check1["current_month_balance"] == 3000.0
    assert t_check1["current_payment_status"] == "Partially Paid"

    # 4. Log unconfirmed UPI payment of ₹3,000 -> MUST NOT reduce balance until owner confirms
    p2 = client.post(
        "/api/payments",
        headers=headers,
        json={
            "tenant_id": tenant_id,
            "billing_month": cur_month,
            "amount": 3000,
            "payment_date": date.today().isoformat(),
            "payment_method": "upi",
            "transaction_reference": "UPI/999888777",
            "owner_confirmed": False,
        },
    )
    assert p2.status_code == 201
    p2_id = p2.json()["id"]
    assert p2.json()["status"] == "pending_verification"

    t_check2 = client.get(f"/api/tenants/{tenant_id}", headers=headers).json()
    assert t_check2["current_month_paid"] == 5000.0
    assert t_check2["current_month_balance"] == 3000.0
    assert t_check2["current_payment_status"] == "Partially Paid"

    # 5. Owner explicitly confirms the second payment -> Remaining ₹0, Paid
    confirm_res = client.patch(
        f"/api/payments/{p2_id}/confirm",
        headers=headers,
        json={"status": "confirmed"},
    )
    assert confirm_res.status_code == 200
    assert confirm_res.json()["status"] == "confirmed"

    t_check3 = client.get(f"/api/tenants/{tenant_id}", headers=headers).json()
    assert t_check3["current_month_paid"] == 8000.0
    assert t_check3["current_month_balance"] == 0.0
    assert t_check3["current_payment_status"] == "Paid"

    # 6. Dashboard reflects exact database totals
    dash = client.get(f"/api/dashboard?month={cur_month}", headers=headers).json()
    assert dash["expected_rent"] == 8000.0
    assert dash["collected_rent"] == 8000.0
    assert dash["outstanding_rent"] == 0.0
    assert dash["active_tenants"] == 1
    assert dash["total_beds"] == 2
    assert dash["occupied_beds"] == 1

    # 7. Delete second payment -> rolls back to ₹3,000 Partially Paid
    del_p2 = client.delete(f"/api/payments/{p2_id}", headers=headers)
    assert del_p2.status_code == 204

    pending = client.get(f"/api/pending-rent?billing_month={cur_month}", headers=headers).json()
    assert pending["total_outstanding"] == 3000.0
    assert pending["partially_paid_count"] == 1
    assert len(pending["items"]) == 1
    assert "3,000" in pending["items"][0]["suggested_message"]

    # 8. Log reminder
    rem = client.post(
        "/api/reminders",
        headers=headers,
        json={
            "tenant_id": tenant_id,
            "billing_month": cur_month,
            "message_text": pending["items"][0]["suggested_message"],
        },
    )
    assert rem.status_code == 201


def test_reports_csv_and_settings(client: TestClient):
    headers = _register_and_auth(client, email="reports@example.com")
    cur_month = current_billing_month()

    reports = client.get(f"/api/reports?month={cur_month}", headers=headers)
    assert reports.status_code == 200
    assert len(reports.json()["monthly_report"]) == 6

    csv_res = client.get("/api/payments/export", headers=headers)
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]

    upd = client.put(
        "/api/settings",
        headers=headers,
        json={
            "property_name": "Emerald Residency PG",
            "upi_id": "emerald@okhdfcbank",
            "default_monthly_rent": 9000,
        },
    )
    assert upd.status_code == 200
    assert upd.json()["property_name"] == "Emerald Residency PG"
    assert upd.json()["default_monthly_rent"] == 9000.0

    pw = client.post(
        "/api/settings/change-password",
        headers=headers,
        json={"current_password": "Password123", "new_password": "NewPassword456"},
    )
    assert pw.status_code == 200


def test_seeded_demo_property_endpoints(tmp_path):
    from app.services.seed import seed_demo_data_if_empty

    db_path = tmp_path / "seeded_demo.db"
    engine = create_engine(
        f"sqlite:///{db_path}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    with TestingSessionLocal() as db:
        seed_demo_data_if_empty(db)
        # Idempotent check
        seed_demo_data_if_empty(db)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as c:
            login_res = c.post(
                "/api/auth/login",
                json={"email": "rajesh@srisairesidency.in", "password": "PayTrack@2026"},
            )
            assert login_res.status_code == 200, login_res.text
            headers = {"Authorization": f"Bearer {login_res.json()['access_token']}"}

            dash = c.get("/api/dashboard", headers=headers).json()
            assert dash["active_tenants"] == 15
            assert dash["expected_rent"] > 0
            assert dash["collected_rent"] > 0
            assert dash["outstanding_rent"] > 0
            assert dash["pending_verification_count"] == 2
            assert len(dash["monthly_series"]) == 6

            rooms = c.get("/api/rooms", headers=headers).json()
            assert len(rooms) == 10

            tenants = c.get("/api/tenants", headers=headers).json()
            assert len(tenants) == 17

            # Verify exact Section 10 split-payment and partial-payment demo tenants
            pranav = next(t for t in tenants if t["full_name"] == "Pranav Kulkarni")
            assert pranav["monthly_rent"] == 8000.0
            assert pranav["current_month_paid"] == 5000.0
            assert pranav["current_month_balance"] == 3000.0
            assert pranav["current_payment_status"] == "Partially Paid"

            sid = next(t for t in tenants if t["full_name"] == "Siddharth Verma")
            assert sid["monthly_rent"] == 8000.0
            assert sid["current_month_paid"] == 8000.0
            assert sid["current_month_balance"] == 0.0
            assert sid["current_payment_status"] == "Paid"

            pending = c.get("/api/pending-rent", headers=headers).json()
            assert pending["total_outstanding"] == dash["outstanding_rent"]

            notifs = c.get("/api/notifications", headers=headers).json()
            assert notifs["count"] > 0

            # Tenant Portal Login (by email & by phone) for Pranav Kulkarni
            t_login = c.post(
                "/api/auth/tenant/login",
                json={"identifier": "pranav.k@gmail.com", "password": "Tenant@2026"},
            )
            assert t_login.status_code == 200, t_login.text
            assert t_login.json()["role"] == "tenant"
            t_headers = {"Authorization": f"Bearer {t_login.json()['access_token']}"}

            # Phone login also works
            t_login_phone = c.post(
                "/api/auth/tenant/login",
                json={"identifier": "9611556677", "password": "Tenant@2026"},
            )
            assert t_login_phone.status_code == 200

            # Strict RBAC separation: tenant cannot access admin endpoints
            assert c.get("/api/dashboard", headers=t_headers).status_code == 403
            assert c.get("/api/tenants", headers=t_headers).status_code == 403
            assert c.get("/api/rooms", headers=t_headers).status_code == 403
            assert c.get("/api/payments", headers=t_headers).status_code == 403
            assert c.get("/api/reports", headers=t_headers).status_code == 403
            assert c.get("/api/settings", headers=t_headers).status_code == 403

            # Admin cannot access tenant-only portal endpoint directly
            assert c.get("/api/tenant/dashboard", headers=headers).status_code == 403

            # Tenant sees ONLY their own ledger & balance (₹3,000 remaining)
            t_dash = c.get("/api/tenant/dashboard", headers=t_headers).json()
            assert t_dash["tenant"]["full_name"] == "Pranav Kulkarni"
            assert t_dash["current_month_balance"] == 3000.0
            assert t_dash["upi_id"] == "srisairesidency@okicici"

            # Tenant submits ₹3,000 UPI reference -> stays pending_verification until Admin confirms
            cur_month = t_dash["current_month"]
            submit_res = c.post(
                "/api/tenant/payments",
                headers=t_headers,
                json={
                    "billing_month": cur_month,
                    "amount": 3000,
                    "payment_date": date.today().isoformat(),
                    "payment_method": "upi",
                    "transaction_reference": "UTR/7788990011",
                    "notes": "Paid via GPay",
                },
            )
            assert submit_res.status_code == 201, submit_res.text
            sub_id = submit_res.json()["id"]
            assert submit_res.json()["status"] == "pending_verification"

            # Balance stays ₹3,000 until Admin verifies
            t_dash_after_submit = c.get("/api/tenant/dashboard", headers=t_headers).json()
            assert t_dash_after_submit["current_month_balance"] == 3000.0
            assert t_dash_after_submit["awaiting_verification_count"] == 1

            # Admin sees the new pending verification in notifications and payments, and confirms it
            admin_payments = c.get(
                "/api/payments?status=pending_verification", headers=headers
            ).json()
            assert any(p["id"] == sub_id for p in admin_payments["items"])

            confirm_res = c.patch(
                f"/api/payments/{sub_id}/confirm",
                headers=headers,
                json={"status": "confirmed"},
            )
            assert confirm_res.status_code == 200

            # Now Tenant's balance drops to ₹0 (Paid)
            t_dash_confirmed = c.get("/api/tenant/dashboard", headers=t_headers).json()
            assert t_dash_confirmed["current_month_balance"] == 0.0
            assert t_dash_confirmed["current_payment_status"] == "Paid"
    finally:
        app.dependency_overrides.clear()
        engine.dispose()

