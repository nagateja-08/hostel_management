import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, QrCode } from 'lucide-react';
import { tenantPortalApi } from '../../api/endpoints';
import { extractErrorMessage } from '../../api/client';
import { Badge, statusToTone } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { PageSkeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../context/ToastContext';
import type { TenantPortalDashboard } from '../../types';
import {
  formatDate,
  formatINR,
  formatMonthLabel,
  formatPaymentMethod,
  formatPaymentStatusLabel,
} from '../../utils/format';

export function TenantPaymentsPage() {
  const { showToast } = useToast();
  const [data, setData] = useState<TenantPortalDashboard | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const res = await tenantPortalApi.getDashboard();
      setData(res);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load payment history'), {
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (loading || !data) {
    return <PageSkeleton />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payment History"
        subtitle="Complete record of your submitted and owner-confirmed rent installments."
        actions={
          <Link to="/tenant/pay">
            <Button variant="primary" icon={<QrCode className="h-3.5 w-3.5" />}>
              Pay / Submit UTR
            </Button>
          </Link>
        }
      />

      {data.payments.length === 0 ? (
        <EmptyState
          icon={<CreditCard className="h-5 w-5" />}
          title="No payments recorded yet"
          description="Submit your UPI or bank transfer reference once you pay monthly rent."
        />
      ) : (
        <div className="surface-3d rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E7EAE6] bg-[#F8F9F6] text-[11px] font-semibold uppercase tracking-wider text-[#777F79]">
                  <th className="py-2.5 pl-5 pr-3">Payment Date</th>
                  <th className="px-3 py-2.5">Billing Month</th>
                  <th className="px-3 py-2.5">Amount</th>
                  <th className="px-3 py-2.5">Method</th>
                  <th className="px-3 py-2.5">Transaction Reference</th>
                  <th className="px-3 py-2.5">Notes</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Verification Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EAE6] text-[13px]">
                {data.payments.map((p) => (
                  <tr key={p.id} className="hover:bg-[#FAFBF9]">
                    <td className="py-3 pl-5 pr-3 text-[#525A54] tabular-nums whitespace-nowrap">
                      {formatDate(p.payment_date)}
                    </td>
                    <td className="px-3 py-3 font-medium text-[#202522]">
                      {formatMonthLabel(p.billing_month)}
                    </td>
                    <td className="px-3 py-3 font-semibold text-[#202522] tabular-nums">
                      {formatINR(p.amount)}
                    </td>
                    <td className="px-3 py-3 text-[#525A54]">
                      {formatPaymentMethod(p.payment_method)}
                    </td>
                    <td className="px-3 py-3 font-mono text-[12px] text-[#4B534D]">
                      {p.transaction_reference || '—'}
                    </td>
                    <td className="px-3 py-3 text-[12px] text-[#777F79] max-w-[220px] truncate">
                      {p.notes || '—'}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right">
                      <Badge tone={statusToTone(p.status)} dot>
                        {formatPaymentStatusLabel(p.status)}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
