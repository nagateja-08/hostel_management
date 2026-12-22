import React, { useEffect, useState } from 'react';
import { tenantsApi } from '../../api/endpoints';
import { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import type { PropertySettings, Room, Tenant } from '../../types';
import { formatINR, getTodayISO } from '../../utils/format';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface TenantFormModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  rooms: Room[];
  settings?: PropertySettings | null;
  editingTenant?: Tenant | null;
  preselectedRoomId?: number | null;
}

export function TenantFormModal({
  open,
  onClose,
  onSaved,
  rooms,
  settings,
  editingTenant,
  preselectedRoomId,
}: TenantFormModalProps) {
  const { showToast } = useToast();
  const isEdit = Boolean(editingTenant);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [roomId, setRoomId] = useState<number | ''>('');
  const [monthlyRent, setMonthlyRent] = useState('');
  const [securityDeposit, setSecurityDeposit] = useState('');
  const [joiningDate, setJoiningDate] = useState(getTodayISO());
  const [rentDueDay, setRentDueDay] = useState('5');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [notes, setNotes] = useState('');
  const [portalActive, setPortalActive] = useState(true);
  const [portalPassword, setPortalPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingTenant) {
      setFullName(editingTenant.full_name);
      setPhone(editingTenant.phone);
      setEmail(editingTenant.email);
      setRoomId(editingTenant.room_id ?? '');
      setMonthlyRent(String(editingTenant.monthly_rent));
      setSecurityDeposit(String(editingTenant.security_deposit));
      setJoiningDate(editingTenant.joining_date);
      setRentDueDay(String(editingTenant.rent_due_day));
      setStatus(editingTenant.status);
      setEmergencyContact(editingTenant.emergency_contact);
      setNotes(editingTenant.notes);
      setPortalActive(editingTenant.portal_active ?? true);
      setPortalPassword('');
    } else {
      const openRoom =
        rooms.find((r) => r.id === preselectedRoomId && r.available_beds > 0) ??
        rooms.find((r) => r.manual_status === 'active' && r.available_beds > 0);
      setFullName('');
      setPhone('');
      setEmail('');
      setRoomId(openRoom?.id ?? '');
      setMonthlyRent(
        String(openRoom?.monthly_rent ?? settings?.default_monthly_rent ?? 8000)
      );
      setSecurityDeposit(String(settings?.default_security_deposit ?? 15000));
      setJoiningDate(getTodayISO());
      setRentDueDay(String(settings?.default_due_day ?? 5));
      setStatus('active');
      setEmergencyContact('');
      setNotes('');
      setPortalActive(true);
      setPortalPassword('Tenant@2026');
    }
  }, [open, editingTenant, preselectedRoomId, rooms, settings]);

  const handleRoomChange = (val: string) => {
    const id = val ? Number(val) : '';
    setRoomId(id);
    if (!isEdit && id) {
      const selected = rooms.find((r) => r.id === id);
      if (selected) {
        setMonthlyRent(String(selected.monthly_rent));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanDigits = phone.replace(/\D/g, '');
    if (cleanDigits.length !== 10 && !(cleanDigits.length === 12 && cleanDigits.startsWith('91'))) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (status === 'active' && !roomId) {
      setError('Please select a room for this active resident.');
      return;
    }
    const rentVal = Number(monthlyRent);
    if (!rentVal || rentVal <= 0) {
      setError('Monthly rent must be greater than ₹0.');
      return;
    }
    const depositVal = Number(securityDeposit || 0);
    if (depositVal < 0) {
      setError('Security deposit cannot be negative.');
      return;
    }
    const dueDayVal = Number(rentDueDay);
    if (dueDayVal < 1 || dueDayVal > 28) {
      setError('Rent due day must be between 1 and 28.');
      return;
    }
    if (portalPassword.trim() && portalPassword.trim().length < 6) {
      setError('Resident portal password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingTenant) {
        await tenantsApi.update(editingTenant.id, {
          full_name: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          room_id: roomId ? Number(roomId) : undefined,
          monthly_rent: rentVal,
          security_deposit: depositVal,
          joining_date: joiningDate,
          rent_due_day: dueDayVal,
          status,
          emergency_contact: emergencyContact.trim(),
          notes: notes.trim(),
          portal_active: portalActive,
          portal_password: portalPassword.trim() || undefined,
        });
        showToast('Resident details updated');
      } else {
        await tenantsApi.create({
          full_name: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          room_id: Number(roomId),
          monthly_rent: rentVal,
          security_deposit: depositVal,
          joining_date: joiningDate,
          rent_due_day: dueDayVal,
          emergency_contact: emergencyContact.trim(),
          notes: notes.trim(),
          portal_active: portalActive,
          portal_password: portalPassword.trim() || 'Tenant@2026',
        });
        showToast('New resident added', {
          description: `${fullName.trim()} assigned to Room ${rooms.find((r) => r.id === Number(roomId))?.room_number ?? ''}.`,
        });
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to save resident'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit ${editingTenant?.full_name}` : 'Add New Tenant'}
      subtitle="Enter resident contact, room assignment, and monthly rent schedule."
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-md border border-[#F1CECE] bg-[#FBEFEF] px-3 py-2 text-[12.5px] text-[#A23333]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-[12.5px] font-medium text-[#202522]">Full Name *</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Aarav Sharma"
              className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              required
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[#202522]">
              Phone Number *
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="10-digit mobile e.g. 9880112233"
              className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] tabular-nums focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              required
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[#202522]">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="resident@example.com"
              className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[#202522]">
              Room Number {status === 'active' ? '*' : ''}
            </label>
            <select
              value={roomId}
              onChange={(e) => handleRoomChange(e.target.value)}
              disabled={status === 'inactive'}
              className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-2.5 text-[13px] text-[#202522] disabled:bg-[#F4F6F3] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              required={status === 'active'}
            >
              <option value="">Select room...</option>
              {rooms.map((r) => {
                const isOwnCurrentRoom = editingTenant?.room_id === r.id;
                const unavailable =
                  r.manual_status === 'maintenance' || (r.available_beds <= 0 && !isOwnCurrentRoom);
                return (
                  <option key={r.id} value={r.id} disabled={unavailable}>
                    Room {r.room_number} ({r.room_type}) —{' '}
                    {r.manual_status === 'maintenance'
                      ? 'Maintenance'
                      : isOwnCurrentRoom
                        ? 'Current room'
                        : `${r.available_beds} bed${r.available_beds === 1 ? '' : 's'} free · ${formatINR(r.monthly_rent)}`}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[#202522]">
              Monthly Rent (₹) *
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
            <label className="block text-[12.5px] font-medium text-[#202522]">
              Joining Date *
            </label>
            <input
              type="date"
              value={joiningDate}
              onChange={(e) => setJoiningDate(e.target.value)}
              className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] tabular-nums focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              required
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[#202522]">
              Security Deposit (₹)
            </label>
            <input
              type="number"
              min="0"
              step="1"
              value={securityDeposit}
              onChange={(e) => setSecurityDeposit(e.target.value)}
              className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] tabular-nums focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[#202522]">
              Monthly Due Date (Day 1–28) *
            </label>
            <input
              type="number"
              min="1"
              max="28"
              value={rentDueDay}
              onChange={(e) => setRentDueDay(e.target.value)}
              className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] tabular-nums focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              required
            />
          </div>

          {isEdit && (
            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">
                Residency Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}
                className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-2.5 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive (Vacated)</option>
              </select>
            </div>
          )}

          <div className={isEdit ? 'sm:col-span-2' : ''}>
            <label className="block text-[12.5px] font-medium text-[#202522]">
              Emergency Contact
            </label>
            <input
              type="text"
              value={emergencyContact}
              onChange={(e) => setEmergencyContact(e.target.value)}
              placeholder="e.g. Father - 9845011223"
              className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[12.5px] font-medium text-[#202522]">Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="KYC reference or special terms"
              className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
            />
          </div>

          <div className="sm:col-span-2 rounded-lg border border-[#E7EAE6] bg-[#F8F9F6] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12.5px] font-semibold text-[#202522]">
                Resident Portal Login Access
              </span>
              <label className="inline-flex items-center gap-2 text-[12.5px] text-[#202522] cursor-pointer">
                <input
                  type="checkbox"
                  checked={portalActive}
                  onChange={(e) => setPortalActive(e.target.checked)}
                  className="accent-[#174C3C]"
                />
                <span>Portal Enabled</span>
              </label>
            </div>
            <div>
              <label className="block text-[11.5px] text-[#777F79]">
                {isEdit
                  ? 'Reset Resident Password (leave blank to keep current password)'
                  : 'Initial Resident Password (sign in with email or phone)'}
              </label>
              <input
                type="text"
                value={portalPassword}
                onChange={(e) => setPortalPassword(e.target.value)}
                placeholder={isEdit ? 'Enter new password to reset (min 6 chars)' : 'Tenant@2026'}
                className="mt-1 h-8 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[12.5px] text-[#202522] focus:border-[#174C3C] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#E7EAE6] pt-4">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {isEdit ? 'Save Changes' : 'Add Tenant'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
