from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_owner
from app.core.database import get_db
from app.models.models import Owner, Room, Tenant
from app.schemas.schemas import (
    RoomCreate,
    RoomOccupancyAction,
    RoomOut,
    RoomTenantBrief,
    RoomUpdate,
)
from app.services.ledger import current_billing_month, ensure_obligation, to_decimal, to_float

router = APIRouter(prefix="/rooms", tags=["rooms"])


def _serialize_room(room: Room, active_tenants: list[Tenant]) -> RoomOut:
    occupied = len(active_tenants)
    if room.manual_status == "maintenance":
        room_status = "Maintenance"
        available = 0
    else:
        available = max(0, room.capacity - occupied)
        if occupied >= room.capacity:
            room_status = "Full"
        elif occupied > 0:
            room_status = "Partially Occupied"
        else:
            room_status = "Vacant"

    return RoomOut(
        id=room.id,
        room_number=room.room_number,
        floor=room.floor,
        room_type=room.room_type,
        capacity=room.capacity,
        occupied_beds=occupied,
        available_beds=available,
        monthly_rent=to_float(room.monthly_rent),
        amenities=room.amenities,
        manual_status=room.manual_status,
        room_status=room_status,
        tenants=[
            RoomTenantBrief(
                id=t.id,
                full_name=t.full_name,
                phone=t.phone,
                monthly_rent=to_float(t.monthly_rent),
                joining_date=t.joining_date,
            )
            for t in sorted(active_tenants, key=lambda x: x.full_name)
        ],
    )


def _get_room_or_404(db: Session, owner_id: int, room_id: int) -> Room:
    room = db.scalar(select(Room).where(Room.id == room_id, Room.owner_id == owner_id))
    if not room:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room not found")
    return room


@router.get("", response_model=list[RoomOut])
def list_rooms(
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    rooms = db.scalars(
        select(Room).where(Room.owner_id == owner.id).order_by(Room.room_number)
    ).all()
    active_tenants = db.scalars(
        select(Tenant).where(Tenant.owner_id == owner.id, Tenant.status == "active")
    ).all()
    by_room: dict[int, list[Tenant]] = {}
    for t in active_tenants:
        if t.room_id is not None:
            by_room.setdefault(t.room_id, []).append(t)
    return [_serialize_room(r, by_room.get(r.id, [])) for r in rooms]


@router.post("", response_model=RoomOut, status_code=status.HTTP_201_CREATED)
def create_room(
    payload: RoomCreate,
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    room_num = payload.room_number.strip()
    dup = db.scalar(
        select(Room).where(Room.owner_id == owner.id, Room.room_number == room_num)
    )
    if dup:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Room {room_num} already exists",
        )
    room = Room(
        owner_id=owner.id,
        room_number=room_num,
        floor=payload.floor.strip(),
        room_type=payload.room_type.strip(),
        capacity=payload.capacity,
        monthly_rent=to_decimal(payload.monthly_rent),
        amenities=payload.amenities.strip(),
        manual_status=payload.manual_status,
    )
    db.add(room)
    db.commit()
    db.refresh(room)
    return _serialize_room(room, [])


@router.put("/{room_id}", response_model=RoomOut)
def update_room(
    room_id: int,
    payload: RoomUpdate,
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    room = _get_room_or_404(db, owner.id, room_id)
    active_tenants = db.scalars(
        select(Tenant).where(
            Tenant.owner_id == owner.id,
            Tenant.room_id == room.id,
            Tenant.status == "active",
        )
    ).all()
    occupied = len(active_tenants)

    if payload.room_number is not None:
        new_num = payload.room_number.strip()
        if new_num != room.room_number:
            dup = db.scalar(
                select(Room).where(Room.owner_id == owner.id, Room.room_number == new_num)
            )
            if dup:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Room {new_num} already exists",
                )
            room.room_number = new_num

    if payload.capacity is not None:
        if payload.capacity < occupied:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot reduce capacity below current occupied beds ({occupied})",
            )
        room.capacity = payload.capacity

    if payload.manual_status is not None:
        if payload.manual_status == "maintenance" and occupied > 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Vacate or transfer active residents before marking room under maintenance",
            )
        room.manual_status = payload.manual_status

    if payload.floor is not None:
        room.floor = payload.floor.strip()
    if payload.room_type is not None:
        room.room_type = payload.room_type.strip()
    if payload.monthly_rent is not None:
        room.monthly_rent = to_decimal(payload.monthly_rent)
    if payload.amenities is not None:
        room.amenities = payload.amenities.strip()

    db.commit()
    db.refresh(room)
    return _serialize_room(room, active_tenants)


@router.post("/{room_id}/occupancy", response_model=RoomOut)
def update_room_occupancy(
    room_id: int,
    payload: RoomOccupancyAction,
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    room = _get_room_or_404(db, owner.id, room_id)
    tenant = db.scalar(
        select(Tenant).where(Tenant.id == payload.tenant_id, Tenant.owner_id == owner.id)
    )
    if not tenant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resident not found")

    active_tenants = db.scalars(
        select(Tenant).where(
            Tenant.owner_id == owner.id,
            Tenant.room_id == room.id,
            Tenant.status == "active",
        )
    ).all()

    if payload.action == "assign":
        if room.manual_status == "maintenance":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot assign a resident to a room under maintenance",
            )
        already_in_room = tenant.room_id == room.id and tenant.status == "active"
        if not already_in_room and len(active_tenants) >= room.capacity:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Room {room.room_number} has no available beds",
            )
        tenant.room_id = room.id
        tenant.status = "active"
        tenant.vacating_date = None
        ensure_obligation(db, owner.id, tenant, current_billing_month())
    elif payload.action == "vacate":
        if tenant.room_id != room.id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Resident is not currently assigned to this room",
            )
        tenant.room_id = None
        tenant.status = "inactive"
        tenant.vacating_date = date.today()

    db.commit()
    updated_tenants = db.scalars(
        select(Tenant).where(
            Tenant.owner_id == owner.id,
            Tenant.room_id == room.id,
            Tenant.status == "active",
        )
    ).all()
    return _serialize_room(room, updated_tenants)


@router.delete("/{room_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_room(
    room_id: int,
    owner: Owner = Depends(get_current_owner),
    db: Session = Depends(get_db),
):
    room = _get_room_or_404(db, owner.id, room_id)
    occupied = db.scalars(
        select(Tenant).where(
            Tenant.owner_id == owner.id,
            Tenant.room_id == room.id,
            Tenant.status == "active",
        )
    ).all()
    if occupied:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete a room that has active residents",
        )
    db.delete(room)
    db.commit()
