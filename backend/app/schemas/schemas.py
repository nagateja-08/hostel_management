from __future__ import annotations

import re
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator

MONTH_RE = re.compile(r"^\d{4}-(0[1-9]|1[0-2])$")


def clean_phone(value: str) -> str:
    digits = re.sub(r"\D", "", value or "")
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    if len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    if len(digits) != 10:
        raise ValueError("Enter a valid 10-digit Indian mobile number")
    return digits


# --- Auth ---

class OwnerRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    phone: str = Field(..., min_length=10, max_length=20)
    password: str = Field(..., min_length=8, max_length=128)
    property_name: str = Field(default="My PG Residency", min_length=2, max_length=150)

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        return clean_phone(v)


class OwnerLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)


class OwnerOut(BaseModel):
    id: int
    full_name: str
    email: str
    phone: str
    property_name: str
    role: Literal["admin"] = "admin"
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: Literal["admin"] = "admin"
    owner: OwnerOut


class TenantLoginRequest(BaseModel):
    identifier: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=1)


class TenantPortalUser(BaseModel):
    id: int
    owner_id: int
    full_name: str
    phone: str
    email: str
    room_id: int | None
    room_number: str
    property_name: str
    status: Literal["active", "inactive"]
    role: Literal["tenant"] = "tenant"


class TenantAuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: Literal["tenant"] = "tenant"
    tenant: TenantPortalUser


# --- Rooms ---

class RoomBase(BaseModel):
    room_number: str = Field(..., min_length=1, max_length=20)
    floor: str = Field(default="1st Floor", min_length=1, max_length=30)
    room_type: str = Field(default="Double Sharing", min_length=1, max_length=40)
    capacity: int = Field(..., ge=1, le=20)
    monthly_rent: float = Field(..., gt=0, le=500000)
    amenities: str = Field(default="", max_length=255)
    manual_status: Literal["active", "maintenance"] = "active"


class RoomCreate(RoomBase):
    pass


class RoomUpdate(BaseModel):
    room_number: str | None = Field(default=None, min_length=1, max_length=20)
    floor: str | None = Field(default=None, min_length=1, max_length=30)
    room_type: str | None = Field(default=None, min_length=1, max_length=40)
    capacity: int | None = Field(default=None, ge=1, le=20)
    monthly_rent: float | None = Field(default=None, gt=0, le=500000)
    amenities: str | None = Field(default=None, max_length=255)
    manual_status: Literal["active", "maintenance"] | None = None


class RoomTenantBrief(BaseModel):
    id: int
    full_name: str
    phone: str
    monthly_rent: float
    joining_date: date


class RoomOut(BaseModel):
    id: int
    room_number: str
    floor: str
    room_type: str
    capacity: int
    occupied_beds: int
    available_beds: int
    monthly_rent: float
    amenities: str
    manual_status: str
    room_status: Literal["Vacant", "Partially Occupied", "Full", "Maintenance"]
    tenants: list[RoomTenantBrief] = []


class RoomOccupancyAction(BaseModel):
    action: Literal["assign", "vacate"]
    tenant_id: int


# --- Tenants ---

class TenantCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=10, max_length=20)
    email: str = Field(default="", max_length=255)
    room_id: int
    monthly_rent: float = Field(..., gt=0, le=500000)
    security_deposit: float = Field(default=0, ge=0, le=1000000)
    joining_date: date
    rent_due_day: int = Field(default=5, ge=1, le=28)
    emergency_contact: str = Field(default="", max_length=120)
    notes: str = Field(default="", max_length=1000)
    portal_password: str | None = Field(default=None, min_length=6, max_length=128)
    portal_active: bool = True

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        return clean_phone(v)


class TenantUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = Field(default=None, min_length=10, max_length=20)
    email: str | None = Field(default=None, max_length=255)
    room_id: int | None = None
    monthly_rent: float | None = Field(default=None, gt=0, le=500000)
    security_deposit: float | None = Field(default=None, ge=0, le=1000000)
    joining_date: date | None = None
    vacating_date: date | None = None
    rent_due_day: int | None = Field(default=None, ge=1, le=28)
    status: Literal["active", "inactive"] | None = None
    emergency_contact: str | None = Field(default=None, max_length=120)
    notes: str | None = Field(default=None, max_length=1000)
    portal_password: str | None = Field(default=None, min_length=6, max_length=128)
    portal_active: bool | None = None

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return clean_phone(v)


class TenantOut(BaseModel):
    id: int
    full_name: str
    phone: str
    email: str
    room_id: int | None
    room_number: str
    monthly_rent: float
    security_deposit: float
    joining_date: date
    vacating_date: date | None
    rent_due_day: int
    status: Literal["active", "inactive"]
    emergency_contact: str
    notes: str
    portal_active: bool = True
    current_month: str
    current_month_expected: float
    current_month_paid: float
    current_month_balance: float
    current_payment_status: Literal["Paid", "Partially Paid", "Pending", "Overdue", "Inactive"]
    overdue_days: int
    due_date: date | None


class TenantMonthlyLedgerItem(BaseModel):
    billing_month: str
    month_label: str
    expected_amount: float
    amount_paid: float
    outstanding_balance: float
    due_date: date
    overdue_days: int
    status: Literal["Paid", "Partially Paid", "Pending", "Overdue"]


class PaymentOut(BaseModel):
    id: int
    tenant_id: int
    tenant_name: str
    tenant_phone: str
    room_id: int | None
    room_number: str
    billing_month: str
    amount: float
    payment_date: date
    payment_method: Literal["upi", "cash", "bank_transfer"]
    transaction_reference: str
    status: Literal["confirmed", "pending_verification", "failed"]
    confirmed_at: datetime | None
    notes: str
    created_at: datetime


class TenantDetailOut(TenantOut):
    monthly_ledger: list[TenantMonthlyLedgerItem]
    payments: list[PaymentOut]


# --- Payments ---

class PaymentCreate(BaseModel):
    tenant_id: int
    billing_month: str
    amount: float = Field(..., gt=0, le=1000000)
    payment_date: date
    payment_method: Literal["upi", "cash", "bank_transfer"]
    transaction_reference: str = Field(default="", max_length=120)
    owner_confirmed: bool = True
    notes: str = Field(default="", max_length=1000)

    @field_validator("billing_month")
    @classmethod
    def validate_month(cls, v: str) -> str:
        if not MONTH_RE.match(v):
            raise ValueError("billing_month must be in YYYY-MM format")
        return v


class PaymentConfirmRequest(BaseModel):
    status: Literal["confirmed", "failed"]
    transaction_reference: str | None = Field(default=None, max_length=120)
    notes: str | None = Field(default=None, max_length=1000)


class PaymentsListResponse(BaseModel):
    items: list[PaymentOut]
    total_collected: float
    collected_this_month: float
    transaction_count: int
    pending_verification_count: int


# --- Pending Rent & Reminders ---

class PendingRentItem(BaseModel):
    tenant_id: int
    tenant_name: str
    phone: str
    room_id: int | None
    room_number: str
    billing_month: str
    month_label: str
    monthly_rent: float
    amount_paid: float
    outstanding_balance: float
    due_date: date
    overdue_days: int
    status: Literal["Pending", "Partially Paid", "Overdue"]
    last_reminded_at: datetime | None = None
    suggested_message: str


class PendingRentSummary(BaseModel):
    items: list[PendingRentItem]
    total_outstanding: float
    pending_count: int
    partially_paid_count: int
    overdue_count: int


class ReminderCreateRequest(BaseModel):
    tenant_id: int
    billing_month: str
    message_text: str = Field(..., min_length=5, max_length=2000)
    channel: Literal["whatsapp"] = "whatsapp"

    @field_validator("billing_month")
    @classmethod
    def validate_month(cls, v: str) -> str:
        if not MONTH_RE.match(v):
            raise ValueError("billing_month must be in YYYY-MM format")
        return v


class ReminderOut(BaseModel):
    id: int
    tenant_id: int
    billing_month: str
    channel: str
    message_text: str
    sent_at: datetime


# --- Dashboard ---

class MonthlyCollectionPoint(BaseModel):
    billing_month: str
    month_label: str
    expected_rent: float
    collected_rent: float
    outstanding_rent: float
    collection_rate: float


class StatusBreakdownItem(BaseModel):
    status: Literal["Paid", "Partially Paid", "Pending"]
    count: int
    amount: float
    percentage: float


class DashboardSummary(BaseModel):
    selected_month: str
    selected_month_label: str
    expected_rent: float
    collected_rent: float
    outstanding_rent: float
    collection_rate: float
    active_tenants: int
    total_beds: int
    occupied_beds: int
    occupancy_rate: float
    pending_verification_count: int
    overdue_tenants_count: int
    monthly_series: list[MonthlyCollectionPoint]
    status_breakdown: list[StatusBreakdownItem]
    recent_transactions: list[PaymentOut]
    pending_rent_items: list[PendingRentItem]


# --- Reports ---

class MonthlyReportRow(BaseModel):
    billing_month: str
    month_label: str
    active_residents: int
    expected_rent: float
    collected_rent: float
    outstanding_rent: float
    collection_rate: float
    paid_count: int
    partial_count: int
    pending_count: int


class PaymentMethodReportRow(BaseModel):
    payment_method: Literal["upi", "cash", "bank_transfer"]
    label: str
    transaction_count: int
    total_amount: float
    share_percentage: float


class ReportsResponse(BaseModel):
    selected_month: str
    monthly_report: list[MonthlyReportRow]
    outstanding_report: list[PendingRentItem]
    payment_methods: list[PaymentMethodReportRow]
    tenant_history: list[PaymentOut]


# --- Settings ---

class SettingsOut(BaseModel):
    owner_name: str
    owner_email: str
    owner_phone: str
    property_name: str
    property_address: str
    contact_phone: str
    upi_id: str
    default_monthly_rent: float
    default_security_deposit: float
    default_due_day: int
    grace_period_days: int
    reminder_channel: str
    auto_reminder_enabled: bool
    reminder_days_before: int
    reminder_template: str


class SettingsUpdateRequest(BaseModel):
    owner_name: str | None = Field(default=None, min_length=2, max_length=120)
    owner_phone: str | None = Field(default=None, min_length=10, max_length=20)
    property_name: str | None = Field(default=None, min_length=2, max_length=150)
    property_address: str | None = Field(default=None, max_length=255)
    contact_phone: str | None = Field(default=None, max_length=20)
    upi_id: str | None = Field(default=None, max_length=100)
    default_monthly_rent: float | None = Field(default=None, gt=0, le=500000)
    default_security_deposit: float | None = Field(default=None, ge=0, le=1000000)
    default_due_day: int | None = Field(default=None, ge=1, le=28)
    grace_period_days: int | None = Field(default=None, ge=0, le=15)
    reminder_channel: Literal["whatsapp"] | None = None
    auto_reminder_enabled: bool | None = None
    reminder_days_before: int | None = Field(default=None, ge=0, le=15)
    reminder_template: str | None = Field(default=None, min_length=10, max_length=2000)

    @field_validator("owner_phone")
    @classmethod
    def validate_owner_phone(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return clean_phone(v)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=8, max_length=128)


# --- Tenant Self-Service Portal ---

class TenantRoomSummary(BaseModel):
    room_number: str
    floor: str
    room_type: str
    capacity: int
    occupied_beds: int
    amenities: str


class TenantPortalDashboard(BaseModel):
    tenant: TenantPortalUser
    property_name: str
    property_address: str
    owner_name: str
    owner_phone: str
    upi_id: str
    monthly_rent: float
    security_deposit: float
    joining_date: date
    rent_due_day: int
    emergency_contact: str
    room: TenantRoomSummary | None
    current_month: str
    current_month_label: str
    current_month_expected: float
    current_month_paid: float
    current_month_balance: float
    current_payment_status: Literal["Paid", "Partially Paid", "Pending", "Overdue", "Inactive"]
    due_date: date | None
    overdue_days: int
    total_paid_all_time: float
    awaiting_verification_count: int
    monthly_ledger: list[TenantMonthlyLedgerItem]
    payments: list[PaymentOut]
    reminders: list[ReminderOut]


class TenantPaymentSubmit(BaseModel):
    billing_month: str
    amount: float = Field(..., gt=0, le=1000000)
    payment_date: date
    payment_method: Literal["upi", "bank_transfer"] = "upi"
    transaction_reference: str = Field(..., min_length=4, max_length=120)
    notes: str = Field(default="", max_length=1000)

    @field_validator("billing_month")
    @classmethod
    def validate_month(cls, v: str) -> str:
        if not MONTH_RE.match(v):
            raise ValueError("billing_month must be in YYYY-MM format")
        return v

