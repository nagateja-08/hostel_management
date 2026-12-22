from __future__ import annotations

from datetime import date, datetime, timezone
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

DEFAULT_REMINDER_TEMPLATE = (
    "Hi {tenant_name}, gentle reminder from {property_name}: your rent of {outstanding_amount} "
    "for Room {room_number} ({month}) was due on {due_date}. Please pay via UPI ({upi_id}) "
    "and share confirmation. Thank you!"
)


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Owner(Base):
    __tablename__ = "owners"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    phone: Mapped[str] = mapped_column(String(20), nullable=False, default="")
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )

    property_settings: Mapped[PropertySettings | None] = relationship(
        back_populates="owner", uselist=False, cascade="all, delete-orphan"
    )
    rooms: Mapped[list[Room]] = relationship(
        back_populates="owner", cascade="all, delete-orphan"
    )
    tenants: Mapped[list[Tenant]] = relationship(
        back_populates="owner", cascade="all, delete-orphan"
    )
    payments: Mapped[list[Payment]] = relationship(
        back_populates="owner", cascade="all, delete-orphan"
    )


class PropertySettings(Base):
    __tablename__ = "property_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    owner_id: Mapped[int] = mapped_column(
        ForeignKey("owners.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    property_name: Mapped[str] = mapped_column(String(150), nullable=False, default="My PG Property")
    property_address: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    contact_phone: Mapped[str] = mapped_column(String(20), nullable=False, default="")
    upi_id: Mapped[str] = mapped_column(String(100), nullable=False, default="")
    default_monthly_rent: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), nullable=False, default=Decimal("8000.00")
    )
    default_security_deposit: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), nullable=False, default=Decimal("15000.00")
    )
    default_due_day: Mapped[int] = mapped_column(Integer, nullable=False, default=5)
    grace_period_days: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    reminder_channel: Mapped[str] = mapped_column(String(30), nullable=False, default="whatsapp")
    auto_reminder_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    reminder_days_before: Mapped[int] = mapped_column(Integer, nullable=False, default=2)
    reminder_template: Mapped[str] = mapped_column(
        Text, nullable=False, default=DEFAULT_REMINDER_TEMPLATE
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )

    owner: Mapped[Owner] = relationship(back_populates="property_settings")


class Room(Base):
    __tablename__ = "rooms"
    __table_args__ = (UniqueConstraint("owner_id", "room_number", name="uq_owner_room_number"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    owner_id: Mapped[int] = mapped_column(
        ForeignKey("owners.id", ondelete="CASCADE"), nullable=False, index=True
    )
    room_number: Mapped[str] = mapped_column(String(20), nullable=False)
    floor: Mapped[str] = mapped_column(String(30), nullable=False, default="1st Floor")
    room_type: Mapped[str] = mapped_column(String(40), nullable=False, default="Double Sharing")
    capacity: Mapped[int] = mapped_column(Integer, nullable=False, default=2)
    monthly_rent: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    amenities: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    manual_status: Mapped[str] = mapped_column(String(30), nullable=False, default="active")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )

    owner: Mapped[Owner] = relationship(back_populates="rooms")
    tenants: Mapped[list[Tenant]] = relationship(back_populates="room")


class Tenant(Base):
    __tablename__ = "tenants"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    owner_id: Mapped[int] = mapped_column(
        ForeignKey("owners.id", ondelete="CASCADE"), nullable=False, index=True
    )
    room_id: Mapped[int | None] = mapped_column(
        ForeignKey("rooms.id", ondelete="SET NULL"), nullable=True, index=True
    )
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    phone: Mapped[str] = mapped_column(String(20), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    monthly_rent: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    security_deposit: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), nullable=False, default=Decimal("0.00")
    )
    joining_date: Mapped[date] = mapped_column(Date, nullable=False)
    vacating_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    rent_due_day: Mapped[int] = mapped_column(Integer, nullable=False, default=5)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="active", index=True)
    emergency_contact: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    portal_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )

    owner: Mapped[Owner] = relationship(back_populates="tenants")
    room: Mapped[Room | None] = relationship(back_populates="tenants")
    obligations: Mapped[list[RentObligation]] = relationship(
        back_populates="tenant", cascade="all, delete-orphan"
    )
    payments: Mapped[list[Payment]] = relationship(
        back_populates="tenant", cascade="all, delete-orphan"
    )
    reminders: Mapped[list[ReminderLog]] = relationship(
        back_populates="tenant", cascade="all, delete-orphan"
    )


class RentObligation(Base):
    __tablename__ = "rent_obligations"
    __table_args__ = (
        UniqueConstraint("tenant_id", "billing_month", name="uq_tenant_billing_month"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    owner_id: Mapped[int] = mapped_column(
        ForeignKey("owners.id", ondelete="CASCADE"), nullable=False, index=True
    )
    tenant_id: Mapped[int] = mapped_column(
        ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, index=True
    )
    billing_month: Mapped[str] = mapped_column(String(7), nullable=False, index=True)
    expected_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )

    tenant: Mapped[Tenant] = relationship(back_populates="obligations")


class Payment(Base):
    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    owner_id: Mapped[int] = mapped_column(
        ForeignKey("owners.id", ondelete="CASCADE"), nullable=False, index=True
    )
    tenant_id: Mapped[int] = mapped_column(
        ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, index=True
    )
    room_id: Mapped[int | None] = mapped_column(
        ForeignKey("rooms.id", ondelete="SET NULL"), nullable=True
    )
    room_number_snapshot: Mapped[str] = mapped_column(String(20), nullable=False, default="")
    billing_month: Mapped[str] = mapped_column(String(7), nullable=False, index=True)
    amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    payment_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    payment_method: Mapped[str] = mapped_column(String(30), nullable=False)  # upi | cash | bank_transfer
    transaction_reference: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    status: Mapped[str] = mapped_column(
        String(30), nullable=False, default="confirmed", index=True
    )  # confirmed | pending_verification | failed
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )

    owner: Mapped[Owner] = relationship(back_populates="payments")
    tenant: Mapped[Tenant] = relationship(back_populates="payments")


class ReminderLog(Base):
    __tablename__ = "reminder_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    owner_id: Mapped[int] = mapped_column(
        ForeignKey("owners.id", ondelete="CASCADE"), nullable=False, index=True
    )
    tenant_id: Mapped[int] = mapped_column(
        ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, index=True
    )
    billing_month: Mapped[str] = mapped_column(String(7), nullable=False, index=True)
    channel: Mapped[str] = mapped_column(String(30), nullable=False, default="whatsapp")
    message_text: Mapped[str] = mapped_column(Text, nullable=False)
    sent_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    tenant: Mapped[Tenant] = relationship(back_populates="reminders")
