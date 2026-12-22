import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Clock3, Copy, QrCode, ShieldAlert } from 'lucide-react';
import { tenantPortalApi } from '../../api/endpoints';
import { extractErrorMessage } from '../../api/client';
import { Badge, statusToTone } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import { PageSkeleton } from '../../components/ui/Skeleton';
import { TiltCard } from '../../components/ui/TiltCard';
import { useToast } from '../../context/ToastContext';
import type { TenantPortalDashboard } from '../../types';
import {
  formatDate,
  formatDateTimeRelative,
  formatINR,
  formatMonthLabel,
  formatPaymentMethod,
  formatPaymentStatusLabel,
  getTimeGreeting,
} from '../../utils/format';

export function TenantOverviewPage() {
  const { showToast } = useToast();
  const [data, setData] = useState<TenantPortalDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedUpi, setCopiedUpi] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const res = await tenantPortalApi.getDashboard();
      setData(res);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to load resident dashboard'), {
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

  const firstName = data.tenant.full_name.split(' ')[0];
  const assignedRoom = data.room;

  const handleCopyUpi = async () => {
    if (!data.upi_id) return;
    try {
      await navigator.clipboard.writeText(data.upi_id);
      setCopiedUpi(true);
      showToast('UPI ID copied');
      window.setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      showToast('Unable to copy UPI ID', { variant: 'error' });
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${getTimeGreeting()}, ${firstName}`}
        subtitle={`${data.property_name} · Room ${data.tenant.room_number} · ${data.current_month_label} Billing`}
        actions={
          <Link to="/tenant/pay">
            <Button variant="primary" icon={<QrCode className="h-3.5 w-3.5" />}>
              {data.current_month_balance > 0 ? 'Pay Rent / Submit UTR' : 'Submit Payment Ref'}
            </Button>
          </Link>
        }
      />

      {data.awaiting_verification_count > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F3DFB8] bg-[#FDF6E9] px-4 py-2.5 text-[13px]">
          <div className="flex items-center gap-2 text-[#7D530E]">
            <Clock3 className="h-4 w-4 shrink-0 text-[#D99A32]" />
            <span>
              <strong>{data.awaiting_verification_count}</strong> payment submission
              {data.awaiting_verification_count === 1 ? ' is' : 's are'} awaiting PG Admin
              confirmation. Your balance will update once the owner verifies receipt.
            </span>
          </div>
          <Link
            to="/tenant/payments"
            className="text-[12.5px] font-semibold text-[#9C6A15] hover:underline"
          >
            View submissions →
          </Link>
        </div>
      )}

      {/* 4 3D Tactile KPI Cards */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <TiltCard className="rounded-lg px-4 py-3.5">
          <div className="text-[12px] font-medium text-[#777F79]">Monthly Rent</div>
          <div className="mt-1.5 text-[24px] font-semibold tracking-[-0.02em] text-[#202522] tabular-nums">
            {formatINR(data.current_month_expected)}
          </div>
          <p className="mt-1 text-[12px] text-[#777F79] tabular-nums">
            Due on {data.rent_due_day}th ({data.due_date ? formatDate(data.due_date) : 'Monthly'})
          </p>
        </TiltCard>

        <TiltCard className="rounded-lg px-4 py-3.5">
          <div className="text-[12px] font-medium text-[#777F79]">
            Confirmed Paid ({data.current_month_label})
          </div>
          <div className="mt-1.5 text-[24px] font-semibold tracking-[-0.02em] text-[#174C3C] tabular-nums">
            {formatINR(data.current_month_paid)}
          </div>
          <p className="mt-1 text-[12px] text-[#777F79]">Verified by PG Admin</p>
        </TiltCard>

        <TiltCard className="rounded-lg px-4 py-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-[#777F79]">Remaining Balance</span>
            <Badge tone={statusToTone(data.current_payment_status)} dot>
              {data.current_payment_status}
            </Badge>
          </div>
          <div
            className={`mt-1.5 text-[24px] font-semibold tracking-[-0.02em] tabular-nums ${
              data.current_month_balance > 0 ? 'text-[#A23333]' : 'text-[#174C3C]'
            }`}
          >
            {formatINR(data.current_month_balance)}
          </div>
          <p className="mt-1 text-[12px] text-[#777F79] tabular-nums">
            {data.overdue_days > 0
              ? `${data.overdue_days} days past due date`
              : data.current_month_balance === 0
                ? 'Settled for this month'
                : 'Due soon'}
          </p>
        </TiltCard>

        <TiltCard className="rounded-lg px-4 py-3.5">
          <div className="text-[12px] font-medium text-[#777F79]">Total Paid (All Time)</div>
          <div className="mt-1.5 text-[24px] font-semibold tracking-[-0.02em] text-[#202522] tabular-nums">
            {formatINR(data.total_paid_all_time)}
          </div>
          <p className="mt-1 text-[12px] text-[#777F79] tabular-nums">
            Security deposit: {formatINR(data.security_deposit)}
          </p>
        </TiltCard>
      </section>

      {/* Main 2-column: UPI Pay Instructions + Monthly Ledger */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5 surface-3d rounded-lg p-5 flex flex-col justify-between space-y-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[#202522]">Pay Rent via UPI</h2>
            <p className="mt-0.5 text-[12.5px] text-[#777F79]">
              Transfer to the property UPI ID below and submit your UTR reference for owner
              confirmation.
            </p>

            <div className="mt-4 rounded-lg border border-[#CFE2D5] bg-[#EAF3ED]/70 p-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#174C3C]">
                Property UPI ID
              </div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="font-mono text-[14px] font-semibold text-[#202522] truncate">
                  {data.upi_id || 'Contact PG Owner for UPI'}
                </span>
                {data.upi_id && (
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={
                      copiedUpi ? (
                        <Check className="h-3.5 w-3.5 text-[#174C3C]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )
                    }
                    onClick={handleCopyUpi}
                  >
                    {copiedUpi ? 'Copied' : 'Copy'}
                  </Button>
                )}
              </div>
            </div>

            {assignedRoom && (
              <div className="mt-4 rounded-lg border border-[#E7EAE6] bg-[#F8F9F6] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12.5px] font-semibold text-[#202522]">
                    Room {assignedRoom.room_number} · {assignedRoom.room_type}
                  </span>
                  <span className="text-[11.5px] text-[#777F79]">{assignedRoom.floor}</span>
                </div>
                <div className="mt-2 flex items-center gap-1.5">
                  {Array.from({ length: assignedRoom.capacity }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`h-3.5 w-6 rounded-[4px] ${
                        idx < assignedRoom.occupied_beds ? 'bed-3d-occupied' : 'bed-3d-available'
                      }`}
                      title={idx < assignedRoom.occupied_beds ? 'Occupied bed' : 'Available bed'}
                    />
                  ))}
                  <span className="ml-1.5 text-[11.5px] text-[#525A54] tabular-nums">
                    {assignedRoom.occupied_beds}/{assignedRoom.capacity} beds occupied
                  </span>
                </div>
                {assignedRoom.amenities && (
                  <p className="mt-2 text-[11.5px] text-[#777F79]">{assignedRoom.amenities}</p>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-[#E7EAE6] pt-3.5">
            <span className="text-[12px] text-[#777F79]">
              Owner: <strong className="text-[#202522]">{data.owner_name}</strong>
            </span>
            <Link to="/tenant/pay">
              <Button variant="primary" size="sm">
                Submit UTR Reference
              </Button>
            </Link>
          </div>
        </div>

        <div className="lg:col-span-7 surface-3d rounded-lg overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E7EAE6] px-5 py-3.5">
            <div>
              <h2 className="text-[16px] font-semibold text-[#202522]">My Monthly Rent Ledger</h2>
              <p className="text-[12px] text-[#777F79]">
                Your monthly billed rent, confirmed payments, and open balances
              </p>
            </div>
            <Link
              to="/tenant/payments"
              className="text-[12.5px] font-medium text-[#174C3C] hover:underline"
            >
              All transactions
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E7EAE6] bg-[#F8F9F6] text-[11px] font-semibold uppercase tracking-wider text-[#777F79]">
                  <th className="py-2.5 pl-5 pr-2">Month</th>
                  <th className="px-2 py-2.5">Rent</th>
                  <th className="px-2 py-2.5">Paid</th>
                  <th className="px-2 py-2.5">Balance</th>
                  <th className="py-2.5 pl-2 pr-5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EAE6] text-[13px]">
                {data.monthly_ledger.map((row) => (
                  <tr key={row.billing_month} className="hover:bg-[#FAFBF9]">
                    <td className="py-2.5 pl-5 pr-2 font-medium text-[#202522]">
                      {row.month_label}
                    </td>
                    <td className="px-2 py-2.5 text-[#525A54] tabular-nums">
                      {formatINR(row.expected_amount)}
                    </td>
                    <td className="px-2 py-2.5 text-[#174C3C] tabular-nums">
                      {formatINR(row.amount_paid)}
                    </td>
                    <td className="px-2 py-2.5 font-semibold text-[#202522] tabular-nums">
                      {formatINR(row.outstanding_balance)}
                    </td>
                    <td className="py-2.5 pl-2 pr-5 text-right">
                      <Badge tone={statusToTone(row.status)}>{row.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Bottom: Recent Payments & Owner Reminders */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7 surface-3d rounded-lg overflow-hidden">
          <div className="border-b border-[#E7EAE6] px-5 py-3.5">
            <h2 className="text-[15.5px] font-semibold text-[#202522]">Recent Payment Receipts</h2>
          </div>
          {data.payments.length === 0 ? (
            <div className="px-5 py-8 text-center text-[13px] text-[#777F79]">
              No payment records yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E7EAE6] bg-[#F8F9F6] text-[11px] font-semibold uppercase tracking-wider text-[#777F79]">
                    <th className="py-2.5 pl-5 pr-2">Date</th>
                    <th className="px-2 py-2.5">Month</th>
                    <th className="px-2 py-2.5">Amount</th>
                    <th className="px-2 py-2.5">Method / Ref</th>
                    <th className="py-2.5 pl-2 pr-5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7EAE6] text-[12.5px]">
                  {data.payments.slice(0, 5).map((p) => (
                    <tr key={p.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-2.5 pl-5 pr-2 text-[#525A54] tabular-nums whitespace-nowrap">
                        {formatDate(p.payment_date)}
                      </td>
                      <td className="px-2 py-2.5 text-[#525A54]">
                        {formatMonthLabel(p.billing_month)}
                      </td>
                      <td className="px-2 py-2.5 font-semibold text-[#202522] tabular-nums">
                        {formatINR(p.amount)}
                      </td>
                      <td className="px-2 py-2.5">
                        <div className="text-[#202522]">{formatPaymentMethod(p.payment_method)}</div>
                        <div className="font-mono text-[11px] text-[#777F79]">
                          {p.transaction_reference || '—'}
                        </div>
                      </td>
                      <td className="py-2.5 pl-2 pr-5 text-right">
                        <Badge tone={statusToTone(p.status)} dot>
                          {formatPaymentStatusLabel(p.status)}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 surface-3d rounded-lg overflow-hidden">
          <div className="border-b border-[#E7EAE6] px-5 py-3.5">
            <h2 className="text-[15.5px] font-semibold text-[#202522]">Notices from PG Admin</h2>
          </div>
          {data.reminders.length === 0 ? (
            <div className="px-5 py-8 text-center text-[13px] text-[#777F79]">
              No pending reminders from management.
            </div>
          ) : (
            <div className="divide-y divide-[#E7EAE6]">
              {data.reminders.slice(0, 3).map((rem) => (
                <div key={rem.id} className="px-5 py-3 space-y-1">
                  <div className="flex items-center justify-between text-[11.5px] text-[#777F79]">
                    <span className="inline-flex items-center gap-1 font-medium text-[#9C6A15]">
                      <ShieldAlert className="h-3.5 w-3.5 text-[#D99A32]" />
                      {formatMonthLabel(rem.billing_month)} Rent Notice
                    </span>
                    <span>{formatDateTimeRelative(rem.sent_at)}</span>
                  </div>
                  <p className="text-[12.5px] text-[#3D4540] leading-relaxed">{rem.message_text}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
