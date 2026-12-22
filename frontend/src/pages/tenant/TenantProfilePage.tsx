import React, { useCallback, useEffect, useState } from 'react';
import { tenantPortalApi } from '../../api/endpoints';
import { extractErrorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import { PageSkeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../context/ToastContext';
import type { TenantPortalDashboard } from '../../types';
import { formatDate, formatINR, formatPhoneIN } from '../../utils/format';

export function TenantProfilePage() {
  const { showToast } = useToast();
  const [data, setData] = useState<TenantPortalDashboard | null>(null);
  const [loading, setLoading] = useState(true);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwError, setPwError] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const res = await tenantPortalApi.getDashboard();
      setData(res);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load profile'), { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('Passwords do not match.');
      return;
    }
    setSavingPw(true);
    try {
      await tenantPortalApi.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Resident portal password updated');
    } catch (err) {
      setPwError(extractErrorMessage(err, 'Unable to update password'));
    } finally {
      setSavingPw(false);
    }
  };

  if (loading || !data) {
    return <PageSkeleton />;
  }

  const assignedRoom = data.room;

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Room & Account"
        subtitle="Your residency details, room assignment, property contact, and portal password."
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6 surface-3d rounded-lg p-5 space-y-4">
          <h2 className="text-[15.5px] font-semibold text-[#202522]">Residency Profile</h2>
          <dl className="divide-y divide-[#E7EAE6] text-[13px]">
            <div className="flex justify-between py-2.5">
              <dt className="text-[#777F79]">Full Name</dt>
              <dd className="font-medium text-[#202522]">{data.tenant.full_name}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-[#777F79]">Mobile</dt>
              <dd className="tabular-nums text-[#202522]">{formatPhoneIN(data.tenant.phone)}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-[#777F79]">Email</dt>
              <dd className="text-[#202522]">{data.tenant.email || '—'}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-[#777F79]">Joining Date</dt>
              <dd className="tabular-nums text-[#202522]">{formatDate(data.joining_date)}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-[#777F79]">Monthly Rent</dt>
              <dd className="font-semibold tabular-nums text-[#202522]">
                {formatINR(data.monthly_rent)}
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-[#777F79]">Security Deposit</dt>
              <dd className="tabular-nums text-[#202522]">{formatINR(data.security_deposit)}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-[#777F79]">Emergency Contact</dt>
              <dd className="text-[#202522]">{data.emergency_contact || '—'}</dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-6 surface-3d rounded-lg p-5 space-y-4">
          <h2 className="text-[15.5px] font-semibold text-[#202522]">Room & Property Details</h2>
          {assignedRoom ? (
            <div className="rounded-lg border border-[#E7EAE6] bg-[#F8F9F6] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[15px] font-semibold text-[#202522]">
                  Room {assignedRoom.room_number}
                </span>
                <span className="text-[12px] text-[#777F79]">
                  {assignedRoom.floor} · {assignedRoom.room_type}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {Array.from({ length: assignedRoom.capacity }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-4 w-7 rounded-[4px] ${
                      idx < assignedRoom.occupied_beds ? 'bed-3d-occupied' : 'bed-3d-available'
                    }`}
                  />
                ))}
                <span className="ml-2 text-[12px] text-[#525A54] tabular-nums">
                  {assignedRoom.occupied_beds}/{assignedRoom.capacity} beds occupied
                </span>
              </div>
              {assignedRoom.amenities && (
                <p className="text-[12px] text-[#777F79]">Amenities: {assignedRoom.amenities}</p>
              )}
            </div>
          ) : (
            <p className="text-[13px] text-[#777F79]">No room currently assigned.</p>
          )}

          <dl className="divide-y divide-[#E7EAE6] text-[13px]">
            <div className="flex justify-between py-2.5">
              <dt className="text-[#777F79]">Property Name</dt>
              <dd className="font-medium text-[#202522]">{data.property_name}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-[#777F79]">Property Address</dt>
              <dd className="text-right text-[#202522] max-w-[260px]">
                {data.property_address || '—'}
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-[#777F79]">PG Admin Contact</dt>
              <dd className="tabular-nums text-[#202522]">
                {data.owner_name} · {formatPhoneIN(data.owner_phone)}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Password update */}
      <form
        onSubmit={handlePasswordChange}
        className="surface-3d grid grid-cols-1 gap-4 rounded-lg p-5 lg:grid-cols-12"
      >
        <div className="lg:col-span-4">
          <h2 className="text-[15.5px] font-semibold text-[#202522]">Change Portal Password</h2>
          <p className="mt-1 text-[12.5px] text-[#777F79]">
            Update your resident login password. Contact your PG Admin if you get locked out.
          </p>
        </div>
        <div className="lg:col-span-8 space-y-3.5">
          {pwError && (
            <div className="rounded-md border border-[#F1CECE] bg-[#FBEFEF] px-3 py-2 text-[12.5px] text-[#A23333]">
              {pwError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">
                Current Password
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
                required
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">
                New Password
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
                required
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">
                Confirm Password
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
                required
              />
            </div>
          </div>
          <div className="flex justify-end border-t border-[#E7EAE6] pt-3.5">
            <Button type="submit" loading={savingPw}>
              Update Password
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
