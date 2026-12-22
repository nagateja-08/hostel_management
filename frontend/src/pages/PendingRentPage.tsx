import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, CreditCard, MessageSquare, Search } from 'lucide-react';
import { pendingRentApi, tenantsApi } from '../api/endpoints';
import { extractErrorMessage } from '../api/client';
import { RecordPaymentModal } from '../components/modals/RecordPaymentModal';
import { WhatsAppReminderModal } from '../components/modals/WhatsAppReminderModal';
import { Badge, statusToTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { PageSkeleton } from '../components/ui/Skeleton';
import { useToast } from '../context/ToastContext';
import type { PendingRentItem, PendingRentSummary, Tenant } from '../types';
import {
  formatDate,
  formatDateTimeRelative,
  formatINR,
  getCurrentBillingMonth,
  getRecentMonthOptions,
} from '../utils/format';

export function PendingRentPage() {
  const { showToast } = useToast();
  const monthOptions = useMemo(() => getRecentMonthOptions(6), []);

  const [billingMonth, setBillingMonth] = useState(getCurrentBillingMonth());
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'partially_paid' | 'overdue'>('all');
  const [search, setSearch] = useState('');

  const [summary, setSummary] = useState<PendingRentSummary | null>(null);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);

  const [reminderTarget, setReminderTarget] = useState<PendingRentItem | null>(null);
  const [payItem, setPayItem] = useState<PendingRentItem | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [pendRes, tRes] = await Promise.all([
        pendingRentApi.list({
          billing_month: billingMonth,
          status: statusFilter,
          search: search.trim() || undefined,
        }),
        tenantsApi.list(),
      ]);
      setSummary(pendRes);
      setTenants(tRes);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load pending rent'), { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [billingMonth, statusFilter, search, showToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  if (loading && !summary) {
    return <PageSkeleton />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Outstanding Payments"
        subtitle="Track unpaid and partially paid rent balances and send verified WhatsApp reminders."
        actions={
          <select
            value={billingMonth}
            onChange={(e) => setBillingMonth(e.target.value)}
            aria-label="Filter by billing month"
            className="h-9 rounded-md border border-[#DCE0DA] bg-white px-2.5 text-[13px] font-medium text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
          >
            {monthOptions.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
            <option value="all">Last 6 Months Combined</option>
          </select>
        }
      />

      {/* Summary metrics */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="rounded-lg border border-[#E7EAE6] bg-white px-4 py-3">
          <div className="text-[12px] text-[#777F79]">Total Outstanding</div>
          <div className="mt-1 text-[22px] font-semibold text-[#202522] tabular-nums">
            {formatINR(summary?.total_outstanding ?? 0)}
          </div>
        </div>
        <div className="rounded-lg border border-[#E7EAE6] bg-white px-4 py-3">
          <div className="text-[12px] text-[#777F79]">Pending (Unpaid)</div>
          <div className="mt-1 text-[22px] font-semibold text-[#9C6A15] tabular-nums">
            {summary?.pending_count ?? 0}
          </div>
        </div>
        <div className="rounded-lg border border-[#E7EAE6] bg-white px-4 py-3">
          <div className="text-[12px] text-[#777F79]">Partially Paid</div>
          <div className="mt-1 text-[22px] font-semibold text-[#9C6A15] tabular-nums">
            {summary?.partially_paid_count ?? 0}
          </div>
        </div>
        <div className="rounded-lg border border-[#E7EAE6] bg-white px-4 py-3">
          <div className="text-[12px] text-[#777F79]">Overdue Balances</div>
          <div className="mt-1 text-[22px] font-semibold text-[#A23333] tabular-nums">
            {summary?.overdue_count ?? 0}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-lg border border-[#E7EAE6] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: 'all', label: 'All Outstanding' },
            { key: 'pending', label: 'Pending' },
            { key: 'partially_paid', label: 'Partially Paid' },
            { key: 'overdue', label: 'Overdue' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() =>
                setStatusFilter(tab.key as 'all' | 'pending' | 'partially_paid' | 'overdue')
              }
              className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                statusFilter === tab.key
                  ? 'bg-[#EAF3ED] text-[#174C3C]'
                  : 'text-[#525A54] hover:bg-[#F4F6F3] hover:text-[#202522]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#777F79]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search resident or room..."
            className="h-9 w-full rounded-md border border-[#DCE0DA] bg-[#F8F9F6] pl-8 pr-3 text-[13px] text-[#202522] placeholder:text-[#777F79] focus:border-[#174C3C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
          />
        </div>
      </div>

      {/* Table */}
      {!summary || summary.items.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-5 w-5 text-[#174C3C]" />}
          title="No outstanding payments"
          description="All residents matching your selected filter have cleared their rent balances."
        />
      ) : (
        <div className="rounded-lg border border-[#E7EAE6] bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E7EAE6] bg-[#F8F9F6] text-[11px] font-semibold uppercase tracking-wider text-[#777F79]">
                  <th className="py-2.5 pl-5 pr-3">Tenant</th>
                  <th className="px-3 py-2.5">Room</th>
                  <th className="px-3 py-2.5">Monthly Rent</th>
                  <th className="px-3 py-2.5">Amount Paid</th>
                  <th className="px-3 py-2.5">Outstanding Balance</th>
                  <th className="px-3 py-2.5">Due Date</th>
                  <th className="px-3 py-2.5">Overdue Days</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EAE6] text-[13px]">
                {summary.items.map((item) => (
                  <tr
                    key={`${item.tenant_id}-${item.billing_month}`}
                    className="hover:bg-[#FAFBF9] transition-colors"
                  >
                    <td className="py-3 pl-5 pr-3">
                      <Link
                        to={`/tenants/${item.tenant_id}`}
                        className="font-medium text-[#202522] hover:text-[#174C3C] hover:underline"
                      >
                        {item.tenant_name}
                      </Link>
                      <div className="text-[11.5px] text-[#777F79]">
                        {item.month_label} · Reminded: {formatDateTimeRelative(item.last_reminded_at)}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-[#525A54] tabular-nums">
                      Room {item.room_number}
                    </td>
                    <td className="px-3 py-3 text-[#525A54] tabular-nums">
                      {formatINR(item.monthly_rent)}
                    </td>
                    <td className="px-3 py-3 text-[#174C3C] tabular-nums">
                      {formatINR(item.amount_paid)}
                    </td>
                    <td className="px-3 py-3 font-semibold text-[#202522] tabular-nums">
                      <div>{formatINR(item.outstanding_balance)}</div>
                      <Badge tone={statusToTone(item.status)} className="mt-1">
                        {item.status}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-[#525A54] tabular-nums whitespace-nowrap">
                      {formatDate(item.due_date)}
                    </td>
                    <td className="px-3 py-3 tabular-nums">
                      {item.overdue_days > 0 ? (
                        <Badge tone="red">{item.overdue_days} days</Badge>
                      ) : (
                        <span className="text-[12px] text-[#777F79]">On schedule</span>
                      )}
                    </td>
                    <td className="py-3 pl-3 pr-5">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={<CreditCard className="h-3.5 w-3.5" />}
                          onClick={() => setPayItem(item)}
                        >
                          Record
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          icon={<MessageSquare className="h-3.5 w-3.5" />}
                          onClick={() => setReminderTarget(item)}
                        >
                          WhatsApp
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <WhatsAppReminderModal
        item={reminderTarget}
        onClose={() => setReminderTarget(null)}
        onSent={() => void loadData()}
      />

      <RecordPaymentModal
        open={Boolean(payItem)}
        onClose={() => setPayItem(null)}
        onSaved={() => void loadData()}
        tenants={tenants}
        initialTenantId={payItem?.tenant_id}
        initialMonth={payItem?.billing_month}
        initialAmount={payItem?.outstanding_balance}
      />
    </div>
  );
}
