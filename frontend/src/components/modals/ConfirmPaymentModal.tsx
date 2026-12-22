import { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { paymentsApi } from '../../api/endpoints';
import { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import type { Payment } from '../../types';
import { formatDate, formatINR, formatPaymentMethod } from '../../utils/format';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function ConfirmPaymentModal({
  payment,
  onClose,
  onUpdated,
}: {
  payment: Payment | null;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState<'confirmed' | 'failed' | null>(null);
  const [error, setError] = useState('');

  if (!payment) return null;

  const handleAction = async (status: 'confirmed' | 'failed') => {
    setError('');
    setSubmitting(status);
    try {
      await paymentsApi.confirm(payment.id, { status });
      showToast(
        status === 'confirmed' ? 'Payment confirmed' : 'Payment marked as failed',
        {
          description:
            status === 'confirmed'
              ? `${formatINR(payment.amount)} credited to ${payment.tenant_name}'s ledger.`
              : `Outstanding balance for ${payment.tenant_name} remains unchanged.`,
          variant: status === 'confirmed' ? 'success' : 'info',
        }
      );
      onUpdated();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to update payment status'));
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <Modal
      open={Boolean(payment)}
      onClose={onClose}
      title="Verify Received Payment"
      subtitle="UPI references are never auto-verified. Confirm only after checking your bank statement."
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        {error && (
          <div className="rounded-md border border-[#F1CECE] bg-[#FBEFEF] px-3 py-2 text-[12.5px] text-[#A23333]">
            {error}
          </div>
        )}

        <div className="rounded-md border border-[#F3DFB8] bg-[#FDF6E9] p-3 flex items-start gap-2.5">
          <ShieldAlert className="h-4 w-4 shrink-0 text-[#9C6A15] mt-0.5" />
          <p className="text-[12.5px] text-[#7D530E] leading-relaxed">
            Verify that <strong>{formatINR(payment.amount)}</strong> has actually been credited in
            your bank or UPI app before confirming.
          </p>
        </div>

        <dl className="divide-y divide-[#E7EAE6] rounded-md border border-[#E7EAE6] text-[13px]">
          <div className="flex justify-between px-3.5 py-2">
            <dt className="text-[#777F79]">Resident</dt>
            <dd className="font-medium text-[#202522]">
              {payment.tenant_name} (Room {payment.room_number})
            </dd>
          </div>
          <div className="flex justify-between px-3.5 py-2">
            <dt className="text-[#777F79]">Amount</dt>
            <dd className="font-semibold text-[#202522] tabular-nums">
              {formatINR(payment.amount)}
            </dd>
          </div>
          <div className="flex justify-between px-3.5 py-2">
            <dt className="text-[#777F79]">Method & Date</dt>
            <dd className="text-[#202522] tabular-nums">
              {formatPaymentMethod(payment.payment_method)} · {formatDate(payment.payment_date)}
            </dd>
          </div>
          <div className="flex justify-between px-3.5 py-2">
            <dt className="text-[#777F79]">Reference</dt>
            <dd className="font-mono text-[12px] text-[#202522]">
              {payment.transaction_reference || 'Not provided'}
            </dd>
          </div>
        </dl>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E7EAE6] pt-4">
          <Button variant="secondary" onClick={onClose} disabled={submitting !== null}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => handleAction('failed')}
            loading={submitting === 'failed'}
            disabled={submitting === 'confirmed'}
          >
            Mark Failed
          </Button>
          <Button
            variant="primary"
            onClick={() => handleAction('confirmed')}
            loading={submitting === 'confirmed'}
            disabled={submitting === 'failed'}
          >
            Confirm Credit Received
          </Button>
        </div>
      </div>
    </Modal>
  );
}
