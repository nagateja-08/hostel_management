import React, { useEffect, useMemo, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { paymentsApi } from '../../api/endpoints';
import { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import type { PaymentMethod, Tenant } from '../../types';
import { formatINR, getCurrentBillingMonth, getRecentMonthOptions, getTodayISO } from '../../utils/format';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface RecordPaymentModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  tenants: Tenant[];
  initialTenantId?: number;
  initialMonth?: string;
  initialAmount?: number;
}

export function RecordPaymentModal({
  open,
  onClose,
  onSaved,
  tenants,
  initialTenantId,
  initialMonth,
  initialAmount,
}: RecordPaymentModalProps) {
  const { showToast } = useToast();
  const monthOptions = useMemo(() => getRecentMonthOptions(12), []);

  const activeOrSelectableTenants = useMemo(
    () =>
      [...tenants].sort((a, b) => {
        if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
        return a.full_name.localeCompare(b.full_name);
      }),
    [tenants]
  );

  const [tenantId, setTenantId] = useState<number | ''>('');
  const [billingMonth, setBillingMonth] = useState(getCurrentBillingMonth());
  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [transactionRef, setTransactionRef] = useState('');
  const [ownerConfirmed, setOwnerConfirmed] = useState(true);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const selectedTenant = useMemo(
    () => tenants.find((t) => t.id === Number(tenantId)),
    [tenants, tenantId]
  );

  useEffect(() => {
    if (!open) return;
    setError('');
    const fallbackTenant =
      initialTenantId ??
      activeOrSelectableTenants.find((t) => t.current_month_balance > 0)?.id ??
      activeOrSelectableTenants[0]?.id ??
      '';
    setTenantId(fallbackTenant);
    setBillingMonth(initialMonth || getCurrentBillingMonth());
    const tObj = tenants.find((t) => t.id === Number(fallbackTenant));
    if (initialAmount !== undefined && initialAmount > 0) {
      setAmount(String(initialAmount));
    } else if (tObj && tObj.current_month_balance > 0) {
      setAmount(String(tObj.current_month_balance));
    } else if (tObj) {
      setAmount(String(tObj.monthly_rent));
    } else {
      setAmount('');
    }
    setPaymentDate(getTodayISO());
    setPaymentMethod('upi');
    setTransactionRef('');
    setOwnerConfirmed(true);
    setNotes('');
  }, [open, initialTenantId, initialMonth, initialAmount, tenants, activeOrSelectableTenants]);

  const handleTenantChange = (nextIdStr: string) => {
    const nextId = nextIdStr ? Number(nextIdStr) : '';
    setTenantId(nextId);
    const t = tenants.find((item) => item.id === nextId);
    if (t) {
      setAmount(
        String(t.current_month_balance > 0 ? t.current_month_balance : t.monthly_rent)
      );
    }
  };

  const parsedAmount = Number(amount) || 0;
  const isCurrentMonthSelected =
    selectedTenant && billingMonth === selectedTenant.current_month;
  const previewExpected = selectedTenant
    ? isCurrentMonthSelected
      ? selectedTenant.current_month_expected
      : selectedTenant.monthly_rent
    : 0;
  const previewAlreadyPaid = selectedTenant
    ? isCurrentMonthSelected
      ? selectedTenant.current_month_paid
      : 0
    : 0;
  const previewNewPaid = ownerConfirmed ? previewAlreadyPaid + parsedAmount : previewAlreadyPaid;
  const previewRemaining = Math.max(0, previewExpected - previewNewPaid);
  const previewStatus =
    previewRemaining === 0 && previewExpected > 0
      ? 'Paid'
      : previewNewPaid > 0
        ? 'Partially Paid'
        : 'Pending';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!tenantId) {
      setError('Please select a resident.');
      return;
    }
    if (parsedAmount <= 0) {
      setError('Payment amount must be greater than ₹0.');
      return;
    }

    setSubmitting(true);
    try {
      await paymentsApi.create({
        tenant_id: Number(tenantId),
        billing_month: billingMonth,
        amount: parsedAmount,
        payment_date: paymentDate,
        payment_method: paymentMethod,
        transaction_reference: transactionRef.trim(),
        owner_confirmed: ownerConfirmed,
        notes: notes.trim(),
      });
      showToast(
        ownerConfirmed ? 'Payment recorded & confirmed' : 'Payment logged for verification',
        {
          description: ownerConfirmed
            ? `${formatINR(parsedAmount)} applied to ${selectedTenant?.full_name}'s balance.`
            : 'Balance will update once you confirm bank/UPI credit.',
        }
      );
      onSaved();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to record payment'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record Payment"
      subtitle="Supports full or partial installments against a resident's monthly rent."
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
            <label className="block text-[12.5px] font-medium text-[#202522]">Resident</label>
            <select
              value={tenantId}
              onChange={(e) => handleTenantChange(e.target.value)}
              className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-2.5 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              required
            >
              <option value="">Select resident...</option>
              {activeOrSelectableTenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.full_name} (Room {t.room_number}) — Balance{' '}
                  {formatINR(t.current_month_balance)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[#202522]">
              Billing Month
            </label>
            <select
              value={billingMonth}
              onChange={(e) => setBillingMonth(e.target.value)}
              className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-2.5 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
            >
              {monthOptions.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-[12.5px] font-medium text-[#202522]">
                Amount (₹)
              </label>
              {selectedTenant && isCurrentMonthSelected && selectedTenant.current_month_balance > 0 && (
                <button
                  type="button"
                  onClick={() => setAmount(String(selectedTenant.current_month_balance))}
                  className="text-[11.5px] font-medium text-[#174C3C] hover:underline"
                >
                  Fill balance ({formatINR(selectedTenant.current_month_balance)})
                </button>
              )}
            </div>
            <input
              type="number"
              min="1"
              step="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 5000"
              className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] tabular-nums focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              required
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[#202522]">
              Payment Method
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-2.5 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
            >
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="bank_transfer">Bank Transfer</option>
            </select>
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[#202522]">
              Payment Date
            </label>
            <input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] tabular-nums focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              required
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[12.5px] font-medium text-[#202522]">
              Transaction Reference {paymentMethod === 'cash' ? '(Optional)' : '(UTR / Ref ID)'}
            </label>
            <input
              type="text"
              value={transactionRef}
              onChange={(e) => setTransactionRef(e.target.value)}
              placeholder={
                paymentMethod === 'upi'
                  ? 'e.g. UPI/635412890123'
                  : paymentMethod === 'bank_transfer'
                    ? 'e.g. IMPS/88492011'
                    : 'Receipt number or note'
              }
              className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
            />
          </div>
        </div>

        {/* Live calculation preview */}
        {selectedTenant && parsedAmount > 0 && (
          <div className="rounded-md border border-[#E7EAE6] bg-[#F8F9F6] px-3.5 py-2.5 text-[12.5px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[#525A54]">
                Monthly Rent: <strong className="text-[#202522] tabular-nums">{formatINR(previewExpected)}</strong>
                {' · '}
                Already Paid: <strong className="text-[#202522] tabular-nums">{formatINR(previewAlreadyPaid)}</strong>
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[#525A54]">
                  New Balance:{' '}
                  <strong className="text-[#202522] tabular-nums">
                    {formatINR(previewRemaining)}
                  </strong>
                </span>
                <Badge
                  tone={
                    !ownerConfirmed
                      ? 'amber'
                      : previewStatus === 'Paid'
                        ? 'green'
                        : previewStatus === 'Partially Paid'
                          ? 'amber'
                          : 'neutral'
                  }
                >
                  {ownerConfirmed ? previewStatus : 'Awaiting Confirmation'}
                </Badge>
              </div>
            </div>
          </div>
        )}

        {/* Owner confirmation control */}
        <div className="rounded-md border border-[#E7EAE6] bg-white p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#202522]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#174C3C]" />
            <span>Payment Verification</span>
          </div>
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="radio"
              name="ownerConfirmed"
              checked={ownerConfirmed}
              onChange={() => setOwnerConfirmed(true)}
              className="mt-0.5 accent-[#174C3C]"
            />
            <span className="text-[12.5px] text-[#3D4540]">
              <strong className="text-[#202522]">Confirmed received</strong> — I have verified this credit in my bank/UPI app or collected cash.
            </span>
          </label>
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="radio"
              name="ownerConfirmed"
              checked={!ownerConfirmed}
              onChange={() => setOwnerConfirmed(false)}
              className="mt-0.5 accent-[#174C3C]"
            />
            <span className="text-[12.5px] text-[#3D4540]">
              <strong className="text-[#202522]">Awaiting bank confirmation</strong> — Log UPI reference now; do not reduce outstanding balance until confirmed.
            </span>
          </label>
        </div>

        <div>
          <label className="block text-[12.5px] font-medium text-[#202522]">Notes (Optional)</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. First installment, electricity adjusted"
            className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#E7EAE6] pt-4">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {ownerConfirmed ? 'Record Confirmed Payment' : 'Log Unverified Entry'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
