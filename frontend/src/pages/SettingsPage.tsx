import React, { useCallback, useEffect, useState } from 'react';
import { settingsApi } from '../api/endpoints';
import { extractErrorMessage } from '../api/client';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { PageSkeleton } from '../components/ui/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { PropertySettings } from '../types';

const TEMPLATE_TOKENS = [
  '{tenant_name}',
  '{room_number}',
  '{outstanding_amount}',
  '{month}',
  '{due_date}',
  '{property_name}',
  '{upi_id}',
];

export function SettingsPage() {
  const { refreshOwner } = useAuth();
  const { showToast } = useToast();

  const [form, setForm] = useState<PropertySettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwLoading, setPwLoading] = useState(false);
  const [pwError, setPwError] = useState('');

  const loadSettings = useCallback(async () => {
    try {
      const res = await settingsApi.get();
      setForm(res);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load settings'), { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const updated = await settingsApi.update({
        owner_name: form.owner_name,
        owner_phone: form.owner_phone,
        property_name: form.property_name,
        property_address: form.property_address,
        contact_phone: form.contact_phone,
        upi_id: form.upi_id,
        default_monthly_rent: Number(form.default_monthly_rent),
        default_security_deposit: Number(form.default_security_deposit),
        default_due_day: Number(form.default_due_day),
        grace_period_days: Number(form.grace_period_days),
        auto_reminder_enabled: form.auto_reminder_enabled,
        reminder_days_before: Number(form.reminder_days_before),
        reminder_template: form.reminder_template,
      });
      setForm(updated);
      await refreshOwner();
      showToast('Settings saved successfully');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to save settings'), { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New passwords do not match.');
      return;
    }
    setPwLoading(true);
    try {
      await settingsApi.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Account password updated');
    } catch (err) {
      setPwError(extractErrorMessage(err, 'Failed to update password'));
    } finally {
      setPwLoading(false);
    }
  };

  if (loading || !form) {
    return <PageSkeleton />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        subtitle="Manage property details, rent defaults, WhatsApp reminder templates, and owner security."
      />

      <form onSubmit={handleSaveSettings} className="space-y-5">
        {/* Property Information */}
        <section className="grid grid-cols-1 gap-4 rounded-lg border border-[#E7EAE6] bg-white p-5 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 className="text-[15.5px] font-semibold text-[#202522]">Property Information</h2>
            <p className="mt-1 text-[12.5px] text-[#777F79]">
              Displayed across resident rent reminders and sidebar navigation.
            </p>
          </div>
          <div className="lg:col-span-8 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">
                Property Name
              </label>
              <input
                type="text"
                value={form.property_name}
                onChange={(e) => setForm({ ...form, property_name: e.target.value })}
                className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
                required
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">
                Owner UPI ID (for rent reminders)
              </label>
              <input
                type="text"
                value={form.upi_id}
                onChange={(e) => setForm({ ...form, upi_id: e.target.value })}
                placeholder="e.g. srisairesidency@okicici"
                className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[12.5px] font-medium text-[#202522]">
                Property Address
              </label>
              <input
                type="text"
                value={form.property_address}
                onChange={(e) => setForm({ ...form, property_address: e.target.value })}
                className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">
                Property Contact Phone
              </label>
              <input
                type="tel"
                value={form.contact_phone}
                onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] tabular-nums focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              />
            </div>
          </div>
        </section>

        {/* Owner Profile */}
        <section className="grid grid-cols-1 gap-4 rounded-lg border border-[#E7EAE6] bg-white p-5 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 className="text-[15.5px] font-semibold text-[#202522]">Owner Profile</h2>
            <p className="mt-1 text-[12.5px] text-[#777F79]">
              Your personal account identity shown on the dashboard greeting.
            </p>
          </div>
          <div className="lg:col-span-8 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">Full Name</label>
              <input
                type="text"
                value={form.owner_name}
                onChange={(e) => setForm({ ...form, owner_name: e.target.value })}
                className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
                required
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">
                Mobile Number
              </label>
              <input
                type="tel"
                value={form.owner_phone}
                onChange={(e) => setForm({ ...form, owner_phone: e.target.value })}
                className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] tabular-nums focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[12.5px] font-medium text-[#202522]">
                Account Email
              </label>
              <input
                type="email"
                value={form.owner_email}
                disabled
                className="mt-1 h-9 w-full rounded-md border border-[#E7EAE6] bg-[#F8F9F6] px-3 text-[13px] text-[#777F79]"
              />
            </div>
          </div>
        </section>

        {/* Monthly Rent Defaults */}
        <section className="grid grid-cols-1 gap-4 rounded-lg border border-[#E7EAE6] bg-white p-5 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 className="text-[15.5px] font-semibold text-[#202522]">Monthly Rent Defaults</h2>
            <p className="mt-1 text-[12.5px] text-[#777F79]">
              Pre-fills new rooms and new resident check-in forms automatically.
            </p>
          </div>
          <div className="lg:col-span-8 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">
                Default Monthly Rent (₹)
              </label>
              <input
                type="number"
                min="1"
                value={form.default_monthly_rent}
                onChange={(e) =>
                  setForm({ ...form, default_monthly_rent: Number(e.target.value) })
                }
                className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] tabular-nums focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">
                Default Security Deposit (₹)
              </label>
              <input
                type="number"
                min="0"
                value={form.default_security_deposit}
                onChange={(e) =>
                  setForm({ ...form, default_security_deposit: Number(e.target.value) })
                }
                className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] tabular-nums focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">
                Default Due Day (1–28)
              </label>
              <input
                type="number"
                min="1"
                max="28"
                value={form.default_due_day}
                onChange={(e) => setForm({ ...form, default_due_day: Number(e.target.value) })}
                className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] tabular-nums focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">
                Grace Period (Days)
              </label>
              <input
                type="number"
                min="0"
                max="15"
                value={form.grace_period_days}
                onChange={(e) => setForm({ ...form, grace_period_days: Number(e.target.value) })}
                className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] tabular-nums focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              />
            </div>
          </div>
        </section>

        {/* Payment Reminder Preferences */}
        <section className="grid grid-cols-1 gap-4 rounded-lg border border-[#E7EAE6] bg-white p-5 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 className="text-[15.5px] font-semibold text-[#202522]">
              Payment Reminder Preferences
            </h2>
            <p className="mt-1 text-[12.5px] text-[#777F79]">
              Customize the pre-filled WhatsApp message before you review and send it.
            </p>
          </div>
          <div className="lg:col-span-8 space-y-3.5">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="block text-[12.5px] font-medium text-[#202522]">
                  Reminder Channel
                </label>
                <input
                  type="text"
                  value="WhatsApp (Owner Reviewed)"
                  disabled
                  className="mt-1 h-9 w-full rounded-md border border-[#E7EAE6] bg-[#F8F9F6] px-3 text-[13px] text-[#777F79]"
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-medium text-[#202522]">
                  Remind Days Before Due Date
                </label>
                <input
                  type="number"
                  min="0"
                  max="15"
                  value={form.reminder_days_before}
                  onChange={(e) =>
                    setForm({ ...form, reminder_days_before: Number(e.target.value) })
                  }
                  className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] tabular-nums focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-[13px] text-[#202522] cursor-pointer">
              <input
                type="checkbox"
                checked={form.auto_reminder_enabled}
                onChange={(e) => setForm({ ...form, auto_reminder_enabled: e.target.checked })}
                className="accent-[#174C3C]"
              />
              <span>Highlight upcoming due reminders in Pending Rent</span>
            </label>

            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">
                WhatsApp Message Template
              </label>
              <textarea
                rows={4}
                value={form.reminder_template}
                onChange={(e) => setForm({ ...form, reminder_template: e.target.value })}
                className="mt-1 w-full rounded-md border border-[#DCE0DA] bg-white p-3 text-[13px] text-[#202522] leading-relaxed focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              />
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span className="text-[11.5px] text-[#777F79]">Variables:</span>
                {TEMPLATE_TOKENS.map((tok) => (
                  <button
                    key={tok}
                    type="button"
                    onClick={() =>
                      setForm({ ...form, reminder_template: `${form.reminder_template} ${tok}` })
                    }
                    className="rounded border border-[#E7EAE6] bg-[#F8F9F6] px-1.5 py-0.5 font-mono text-[11px] text-[#525A54] hover:border-[#174C3C] hover:text-[#174C3C]"
                  >
                    {tok}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end border-t border-[#E7EAE6] pt-4">
              <Button type="submit" loading={saving}>
                Save Preferences
              </Button>
            </div>
          </div>
        </section>
      </form>

      {/* Account Settings / Change Password */}
      <form
        onSubmit={handleChangePassword}
        className="grid grid-cols-1 gap-4 rounded-lg border border-[#E7EAE6] bg-white p-5 lg:grid-cols-12"
      >
        <div className="lg:col-span-4">
          <h2 className="text-[15.5px] font-semibold text-[#202522]">Account Security</h2>
          <p className="mt-1 text-[12.5px] text-[#777F79]">
            Update your owner password to keep financial records secure.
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
          <div className="flex justify-end border-t border-[#E7EAE6] pt-4">
            <Button type="submit" variant="secondary" loading={pwLoading}>
              Update Password
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
