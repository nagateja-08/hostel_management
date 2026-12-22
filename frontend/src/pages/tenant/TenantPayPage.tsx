import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Copy, ShieldCheck } from 'lucide-react';
import { tenantPortalApi } from '../../api/endpoints';
import { extractErrorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import { PageSkeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../context/ToastContext';
import type { TenantPortalDashboard } from '../../types';
import {
  formatINR,
  formatPhoneIN,
  getCurrentBillingMonth,
  getRecentMonthOptions,
  getTodayISO,
} from '../../utils/format';

export function TenantPayPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const monthOptions = useMemo(() => getRecentMonthOptions(6), []);

  const [data, setData] = useState<TenantPortalDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const [billingMonth, setBillingMonth] = useState(getCurrentBillingMonth());
  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'bank_transfer'>('upi');
  const [transactionReference, setTransactionReference] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const res = await tenantPortalApi.getDashboard();
      setData(res);
      setBillingMonth(res.current_month);
      setAmount(
        String(res.current_month_balance > 0 ? res.current_month_balance : res.monthly_rent)
      );
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load payment instructions'), {
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCopy = async () => {
    if (!data?.upi_id) return;
    try {
      await navigator.clipboard.writeText(data.upi_id);
      setCopied(true);
      showToast('UPI ID copied');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Unable to copy UPI ID', { variant: 'error' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const amt = Number(amount);
    if (!amt || amt <= 0) {
      setError('Enter a valid amount greater than ₹0.');
      return;
    }
    if (transactionReference.trim().length < 4) {
      setError('Enter your UPI UTR or bank transaction reference ID (min 4 characters).');
      return;
    }

    setSubmitting(true);
    try {
      await tenantPortalApi.submitPayment({
        billing_month: billingMonth,
        amount: amt,
        payment_date: paymentDate,
        payment_method: paymentMethod,
        transaction_reference: transactionReference.trim(),
        notes: notes.trim(),
      });
      showToast('Payment reference submitted', {
        description: 'Sent to your PG Admin for manual bank confirmation.',
      });
      navigate('/tenant/payments');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to submit payment reference'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !data) {
    return <PageSkeleton />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pay Rent & Submit UTR"
        subtitle="Pay directly via UPI or IMPS/NEFT, then enter your transaction reference for owner confirmation."
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5 surface-3d rounded-lg p-5 space-y-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[#202522]">1. Transfer Rent Amount</h2>
            <p className="mt-0.5 text-[12.5px] text-[#777F79]">
              Use GPay, PhonePe, Paytm, BHIM, or bank transfer with the details below.
            </p>
          </div>

          <div className="rounded-lg border border-[#CFE2D5] bg-[#EAF3ED]/70 p-4 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#174C3C]">
              Property UPI ID
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[15px] font-semibold text-[#202522]">
                {data.upi_id || 'Ask PG Admin for UPI ID'}
              </span>
              {data.upi_id && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={
                    copied ? (
                      <Check className="h-3.5 w-3.5 text-[#174C3C]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )
                  }
                  onClick={handleCopy}
                >
                  {copied ? 'Copied' : 'Copy'}
                </Button>
              )}
            </div>
            <p className="text-[12px] text-[#3D4540]">
              Payee: <strong>{data.property_name}</strong> ({data.owner_name} ·{' '}
              {formatPhoneIN(data.owner_phone)})
            </p>
          </div>

          <dl className="divide-y divide-[#E7EAE6] rounded-lg border border-[#E7EAE6] bg-white text-[13px]">
            <div className="flex justify-between px-3.5 py-2.5">
              <dt className="text-[#777F79]">Current Month Rent</dt>
              <dd className="font-medium text-[#202522] tabular-nums">
                {formatINR(data.current_month_expected)}
              </dd>
            </div>
            <div className="flex justify-between px-3.5 py-2.5">
              <dt className="text-[#777F79]">Confirmed Paid</dt>
              <dd className="font-medium text-[#174C3C] tabular-nums">
                {formatINR(data.current_month_paid)}
              </dd>
            </div>
            <div className="flex justify-between px-3.5 py-2.5">
              <dt className="text-[#777F79]">Remaining Balance</dt>
              <dd className="font-semibold text-[#202522] tabular-nums">
                {formatINR(data.current_month_balance)}
              </dd>
            </div>
          </dl>

          <div className="flex items-start gap-2 rounded-md border border-[#E7EAE6] bg-[#F8F9F6] p-3 text-[12px] text-[#525A54]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#174C3C] mt-0.5" />
            <span>
              UPI references are never auto-approved. Your PG Admin verifies bank credit manually
              before marking rent as Paid.
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="lg:col-span-7 surface-3d rounded-lg p-5 space-y-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[#202522]">
              2. Submit Payment Confirmation
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#777F79]">
              Partial installments are supported. Submit each transfer with its exact UTR / Ref ID.
            </p>
          </div>

          {error && (
            <div className="rounded-md border border-[#F1CECE] bg-[#FBEFEF] px-3 py-2 text-[12.5px] text-[#A23333]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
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
                  Amount Paid (₹)
                </label>
                {data.current_month_balance > 0 && (
                  <button
                    type="button"
                    onClick={() => setAmount(String(data.current_month_balance))}
                    className="text-[11.5px] font-medium text-[#174C3C] hover:underline"
                  >
                    Fill balance ({formatINR(data.current_month_balance)})
                  </button>
                )}
              </div>
              <input
                type="number"
                min="1"
                step="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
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
                onChange={(e) => setPaymentMethod(e.target.value as 'upi' | 'bank_transfer')}
                className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-2.5 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              >
                <option value="upi">UPI (GPay / PhonePe / Paytm)</option>
                <option value="bank_transfer">Bank Transfer (IMPS / NEFT)</option>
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
                UPI UTR / Transaction Reference ID *
              </label>
              <input
                type="text"
                value={transactionReference}
                onChange={(e) => setTransactionReference(e.target.value)}
                placeholder="e.g. UPI/635499812340 or 12-digit UTR number"
                className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] font-mono focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
                required
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[12.5px] font-medium text-[#202522]">
                Note to PG Admin (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Paid balance ₹3,000 via Google Pay"
                className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
              />
            </div>
          </div>

          <div className="flex justify-end border-t border-[#E7EAE6] pt-4">
            <Button type="submit" loading={submitting}>
              Submit Payment for Owner Verification
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
