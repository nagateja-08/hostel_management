import { useMemo, useState } from 'react';
import { UserMinus, UserPlus } from 'lucide-react';
import { roomsApi } from '../../api/endpoints';
import { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import type { Room, Tenant } from '../../types';
import { formatDate, formatINR, formatPhoneIN } from '../../utils/format';
import { Badge, statusToTone } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function RoomOccupancyModal({
  room,
  allTenants,
  onClose,
  onUpdated,
  onAddNewTenantToRoom,
}: {
  room: Room | null;
  allTenants: Tenant[];
  onClose: () => void;
  onUpdated: () => void;
  onAddNewTenantToRoom: (roomId: number) => void;
}) {
  const { showToast } = useToast();
  const [selectedTenantId, setSelectedTenantId] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const assignableTenants = useMemo(() => {
    if (!room) return [];
    return allTenants.filter((t) => t.room_id !== room.id);
  }, [allTenants, room]);

  if (!room) return null;

  const handleVacate = async (tenantId: number, name: string) => {
    setBusy(true);
    try {
      await roomsApi.updateOccupancy(room.id, { action: 'vacate', tenant_id: tenantId });
      showToast(`${name} vacated from Room ${room.room_number}`);
      onUpdated();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to update occupancy'), { variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const handleAssign = async () => {
    if (!selectedTenantId) return;
    setBusy(true);
    try {
      await roomsApi.updateOccupancy(room.id, {
        action: 'assign',
        tenant_id: Number(selectedTenantId),
      });
      setSelectedTenantId('');
      showToast(`Resident assigned to Room ${room.room_number}`);
      onUpdated();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to assign resident'), { variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={Boolean(room)}
      onClose={onClose}
      title={`Room ${room.room_number} Occupancy`}
      subtitle={`${room.floor} · ${room.room_type} · ${formatINR(room.monthly_rent)}/bed`}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-md border border-[#E7EAE6] bg-[#F8F9F6] px-3.5 py-2.5 text-[12.5px]">
          <div className="flex items-center gap-3 tabular-nums">
            <span>
              Capacity: <strong>{room.capacity}</strong>
            </span>
            <span>
              Occupied: <strong>{room.occupied_beds}</strong>
            </span>
            <span>
              Available: <strong>{room.available_beds}</strong>
            </span>
          </div>
          <Badge tone={statusToTone(room.room_status)}>{room.room_status}</Badge>
        </div>

        <div>
          <h3 className="text-[12.5px] font-semibold text-[#202522] mb-2">Current Residents</h3>
          {room.tenants.length === 0 ? (
            <div className="rounded-md border border-dashed border-[#DCE0DA] px-4 py-5 text-center text-[12.5px] text-[#777F79]">
              No residents currently occupy this room.
            </div>
          ) : (
            <div className="divide-y divide-[#E7EAE6] rounded-md border border-[#E7EAE6]">
              {room.tenants.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                  <div>
                    <div className="text-[13px] font-medium text-[#202522]">{t.full_name}</div>
                    <div className="text-[11.5px] text-[#777F79] tabular-nums">
                      {formatPhoneIN(t.phone)} · Joined {formatDate(t.joining_date)}
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<UserMinus className="h-3.5 w-3.5 text-[#A23333]" />}
                    onClick={() => handleVacate(t.id, t.full_name)}
                    disabled={busy}
                  >
                    Vacate Bed
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        {room.available_beds > 0 && room.manual_status !== 'maintenance' && (
          <div className="border-t border-[#E7EAE6] pt-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[12.5px] font-semibold text-[#202522]">
                Fill Available Bed ({room.available_beds} open)
              </h3>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onAddNewTenantToRoom(room.id);
                }}
                className="text-[12px] font-medium text-[#174C3C] hover:underline"
              >
                + Check in new resident
              </button>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={selectedTenantId}
                onChange={(e) => setSelectedTenantId(e.target.value)}
                className="h-9 flex-1 rounded-md border border-[#DCE0DA] bg-white px-2.5 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              >
                <option value="">Move existing or reactivate resident...</option>
                {assignableTenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name} ({t.status === 'active' ? `currently Room ${t.room_number}` : 'Inactive'})
                  </option>
                ))}
              </select>
              <Button
                variant="primary"
                size="md"
                icon={<UserPlus className="h-3.5 w-3.5" />}
                onClick={handleAssign}
                disabled={!selectedTenantId || busy}
              >
                Assign
              </Button>
            </div>
          </div>
        )}

        <div className="flex justify-end border-t border-[#E7EAE6] pt-4">
          <Button variant="secondary" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </Modal>
  );
}
