import React, { useEffect, useState } from 'react';
import { roomsApi } from '../../api/endpoints';
import { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import type { Room } from '../../types';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function RoomFormModal({
  open,
  onClose,
  onSaved,
  editingRoom,
  defaultRent = 8500,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  editingRoom?: Room | null;
  defaultRent?: number;
}) {
  const { showToast } = useToast();
  const isEdit = Boolean(editingRoom);

  const [roomNumber, setRoomNumber] = useState('');
  const [floor, setFloor] = useState('1st Floor');
  const [roomType, setRoomType] = useState('Double Sharing');
  const [capacity, setCapacity] = useState('2');
  const [monthlyRent, setMonthlyRent] = useState(String(defaultRent));
  const [amenities, setAmenities] = useState('Attached Bath, Wi-Fi, Cupboard');
  const [manualStatus, setManualStatus] = useState<'active' | 'maintenance'>('active');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingRoom) {
      setRoomNumber(editingRoom.room_number);
      setFloor(editingRoom.floor);
      setRoomType(editingRoom.room_type);
      setCapacity(String(editingRoom.capacity));
      setMonthlyRent(String(editingRoom.monthly_rent));
      setAmenities(editingRoom.amenities);
      setManualStatus(editingRoom.manual_status);
    } else {
      setRoomNumber('');
      setFloor('1st Floor');
      setRoomType('Double Sharing');
      setCapacity('2');
      setMonthlyRent(String(defaultRent));
      setAmenities('Attached Bath, Wi-Fi, Cupboard');
      setManualStatus('active');
    }
  }, [open, editingRoom, defaultRent]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const capVal = Number(capacity);
    const rentVal = Number(monthlyRent);
    if (!roomNumber.trim()) {
      setError('Room number is required.');
      return;
    }
    if (capVal < 1 || capVal > 20) {
      setError('Room capacity must be between 1 and 20 beds.');
      return;
    }
    if (rentVal <= 0) {
      setError('Monthly room rent must be greater than ₹0.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        room_number: roomNumber.trim(),
        floor: floor.trim(),
        room_type: roomType.trim(),
        capacity: capVal,
        monthly_rent: rentVal,
        amenities: amenities.trim(),
        manual_status: manualStatus,
      };
      if (editingRoom) {
        await roomsApi.update(editingRoom.id, payload);
        showToast(`Room ${roomNumber.trim()} updated`);
      } else {
        await roomsApi.create(payload);
        showToast(`Room ${roomNumber.trim()} added`);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save room'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit Room ${editingRoom?.room_number}` : 'Add New Room'}
      subtitle="Define bed capacity, monthly per-bed tariff, and room availability."
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-md border border-[#F1CECE] bg-[#FBEFEF] px-3 py-2 text-[12.5px] text-[#A23333]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className="block text-[12.5px] font-medium text-[#202522]">
              Room Number *
            </label>
            <input
              type="text"
              value={roomNumber}
              onChange={(e) => setRoomNumber(e.target.value)}
              placeholder="e.g. 303"
              className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              required
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[#202522]">Floor</label>
            <input
              type="text"
              value={floor}
              onChange={(e) => setFloor(e.target.value)}
              placeholder="e.g. 3rd Floor"
              className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              required
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[#202522]">Room Type</label>
            <select
              value={roomType}
              onChange={(e) => {
                setRoomType(e.target.value);
                if (!isEdit) {
                  if (e.target.value === 'Single') setCapacity('1');
                  else if (e.target.value === 'Double Sharing') setCapacity('2');
                  else if (e.target.value === 'Triple Sharing') setCapacity('3');
                }
              }}
              className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-2.5 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
            >
              <option value="Single">Single</option>
              <option value="Double Sharing">Double Sharing</option>
              <option value="Triple Sharing">Triple Sharing</option>
              <option value="Four Sharing">Four Sharing</option>
            </select>
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[#202522]">
              Bed Capacity *
            </label>
            <input
              type="number"
              min={editingRoom ? Math.max(1, editingRoom.occupied_beds) : 1}
              max="20"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] tabular-nums focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              required
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[#202522]">
              Monthly Rent / Bed (₹) *
            </label>
            <input
              type="number"
              min="1"
              step="1"
              value={monthlyRent}
              onChange={(e) => setMonthlyRent(e.target.value)}
              className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] tabular-nums focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              required
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[#202522]">Status</label>
            <select
              value={manualStatus}
              onChange={(e) => setManualStatus(e.target.value as 'active' | 'maintenance')}
              className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-2.5 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
            >
              <option value="active">Active</option>
              <option value="maintenance">Under Maintenance</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[12.5px] font-medium text-[#202522]">Amenities</label>
            <input
              type="text"
              value={amenities}
              onChange={(e) => setAmenities(e.target.value)}
              placeholder="e.g. Attached Bath, Wi-Fi, Balcony"
              className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#E7EAE6] pt-4">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {isEdit ? 'Save Room' : 'Add Room'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
