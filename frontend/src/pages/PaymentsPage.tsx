import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  CreditCard,
  Download,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { paymentsApi, tenantsApi } from '../api/endpoints';
import { extractErrorMessage } from '../api/client';
import { ConfirmPaymentModal } from '../components/modals/ConfirmPaymentModal';
import { RecordPaymentModal } from '../components/modals/RecordPaymentModal';
import { Badge, statusToTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { PageSkeleton } from '../components/ui/Skeleton';
import { useToast } from '../context/ToastContext';
import type { Payment, PaymentsListResponse, Tenant } from '../types';
import {
  formatDate,
  formatINR,
  formatMonthLabel,
  formatPaymentMethod,
  formatPaymentStatusLabel,
} from '../utils/format';

export function PaymentsPage() {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [data, setData] = useState<PaymentsListResponse | null>(null);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [recordOpen, setRecordOpen] = useState(false);
  const [verifyTarget, setVerifyTarget] = useState<Payment | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Payment | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [payRes, tRes] = await Promise.all([
        paymentsApi.list({
          search: search.trim() || undefined,
          payment_method: methodFilter,
          status: statusFilter,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
        }),
        tenantsApi.list(),
      ]);
      setData(payRes);
      setTenants(tRes);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load payments'), { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [search, methodFilter, statusFilter, startDate, endDate, showToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  const handleExport = async () => {
    setExporting(true);
    try {
      await paymentsApi.exportCsv({
        search: search.trim() || undefined,
        payment_method: methodFilter,
        status: statusFilter,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
      });
      showToast('Payments CSV downloaded');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to export CSV'), { variant: 'error' });
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await paymentsApi.remove(deleteTarget.id);
      showToast('Payment entry deleted', {
        description: `Balance for ${deleteTarget.tenant_name} recalculated automatically.`,
      });
      setDeleteTarget(null);
      void loadData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to delete payment'), { variant: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  if (loading && !data) {
    return <PageSkeleton />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payments"
        subtitle="Record rent receipts, verify UPI credits manually, and export transaction logs."
        actions={
          <>
            <Button
              variant="secondary"
              icon={<Download className="h-3.5 w-3.5" />}
              onClick={() => void handleExport()}
              loading={exporting}
            >
              Export CSV
            </Button>
            <Button
              variant="primary"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => setRecordOpen(true)}
            >
              Record Payment
            </Button>
          </>
        }
      />

      {/* Financial summary strip */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="rounded-lg border border-[#E7EAE6] bg-white px-4 py-3.5">
          <div className="text-[12px] text-[#777F79]">Total Collected (Confirmed)</div>
          <div className="mt-1 text-[24px] font-semibold text-[#202522] tabular-nums">
            {formatINR(data?.total_collected ?? 0)}
          </div>
          <div className="mt-0.5 text-[11.5px] text-[#777F79]">
            All confirmed rent receipts across cycles
          </div>
        </div>

        <div className="rounded-lg border border-[#E7EAE6] bg-white px-4 py-3.5">
          <div className="text-[12px] text-[#777F79]">Payments This Month</div>
          <div className="mt-1 text-[24px] font-semibold text-[#174C3C] tabular-nums">
            {formatINR(data?.collected_this_month ?? 0)}
          </div>
          <div className="mt-0.5 text-[11.5px] text-[#777F79]">
            Confirmed against current billing month
          </div>
        </div>

        <div className="rounded-lg border border-[#E7EAE6] bg-white px-4 py-3.5">
          <div className="text-[12px] text-[#777F79]">Transaction Count</div>
          <div className="mt-1 text-[24px] font-semibold text-[#202522] tabular-nums">
            {data?.transaction_count ?? 0}
          </div>
          <div className="mt-0.5 text-[11.5px] text-[#777F79] tabular-nums">
            {(data?.pending_verification_count ?? 0) > 0 ? (
              <span className="font-medium text-[#9C6A15]">
                {data?.pending_verification_count} awaiting owner confirmation
              </span>
            ) : (
              'All logged transactions verified'
            )}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-lg border border-[#E7EAE6] bg-white p-3.5">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-4 min-w-0">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#777F79]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search resident, room, or UTR ref..."
              className="h-9 w-full rounded-md border border-[#DCE0DA] bg-[#F8F9F6] pl-8 pr-3 text-[13px] text-[#202522] placeholder:text-[#777F79] focus:border-[#174C3C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
            />
          </div>

          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            aria-label="Filter by payment method"
            className="h-9 lg:col-span-2 min-w-0 rounded-md border border-[#DCE0DA] bg-white px-2.5 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
          >
            <option value="all">All Methods</option>
            <option value="upi">UPI</option>
            <option value="cash">Cash</option>
            <option value="bank_transfer">Bank Transfer</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              const val = e.target.value;
              setStatusFilter(val);
              if (val === 'all') {
                searchParams.delete('status');
              } else {
                searchParams.set('status', val);
              }
              setSearchParams(searchParams, { replace: true });
            }}
            aria-label="Filter by confirmation status"
            className="h-9 lg:col-span-2 min-w-0 rounded-md border border-[#DCE0DA] bg-white px-2.5 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
          >
            <option value="all">All Statuses</option>
            <option value="confirmed">Confirmed</option>
            <option value="pending_verification">Awaiting Confirmation</option>
            <option value="failed">Failed</option>
          </select>

          <div className="flex items-center gap-1.5 sm:col-span-2 lg:col-span-4 min-w-0">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              aria-label="Start date"
              title="From date"
              className="h-9 min-w-0 flex-1 rounded-md border border-[#DCE0DA] bg-white px-2.5 text-[12px] text-[#202522] tabular-nums focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
            />
            <span className="shrink-0 text-[#777F79]">–</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-label="End date"
              title="To date"
              className="h-9 min-w-0 flex-1 rounded-md border border-[#DCE0DA] bg-white px-2.5 text-[12px] text-[#202522] tabular-nums focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      {!data || data.items.length === 0 ? (
        <EmptyState
          icon={<CreditCard className="h-5 w-5" />}
          title="No transactions found"
          description="Try adjusting your date or payment method filters, or record a new rent payment."
          action={
            <Button
              variant="primary"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => setRecordOpen(true)}
            >
              Record Payment
            </Button>
          }
        />
      ) : (
        <div className="rounded-lg border border-[#E7EAE6] bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E7EAE6] bg-[#F8F9F6] text-[11px] font-semibold uppercase tracking-wider text-[#777F79]">
                  <th className="py-2.5 pl-5 pr-3">Tenant Name</th>
                  <th className="px-3 py-2.5">Room</th>
                  <th className="px-3 py-2.5">Amount</th>
                  <th className="px-3 py-2.5">Payment Date</th>
                  <th className="px-3 py-2.5">Method</th>
                  <th className="px-3 py-2.5">Transaction Reference</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EAE6] text-[13px]">
                {data.items.map((p) => (
                  <tr key={p.id} className="hover:bg-[#FAFBF9] transition-colors">
                    <td className="py-3 pl-5 pr-3">
                      <Link
                        to={`/tenants/${p.tenant_id}`}
                        className="font-medium text-[#202522] hover:text-[#174C3C] hover:underline"
                      >
                        {p.tenant_name}
                      </Link>
                      <div className="text-[11.5px] text-[#777F79]">
                        Rent: {formatMonthLabel(p.billing_month)}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-[#525A54] tabular-nums">{p.room_number}</td>
                    <td className="px-3 py-3 font-semibold text-[#202522] tabular-nums">
                      {formatINR(p.amount)}
                    </td>
                    <td className="px-3 py-3 text-[#525A54] tabular-nums whitespace-nowrap">
                      {formatDate(p.payment_date)}
                    </td>
                    <td className="px-3 py-3 text-[#525A54]">
                      {formatPaymentMethod(p.payment_method)}
                    </td>
                    <td className="px-3 py-3">
                      <span className="font-mono text-[12px] text-[#4B534D]">
                        {p.transaction_reference || '—'}
                      </span>
                      {p.notes && (
                        <div className="max-w-[200px] truncate text-[11px] text-[#777F79]">
                          {p.notes}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={statusToTone(p.status)} dot>
                        {formatPaymentStatusLabel(p.status)}
                      </Badge>
                    </td>
                    <td className="py-3 pl-3 pr-5">
                      <div className="flex items-center justify-end gap-1.5">
                        {p.status === 'pending_verification' && (
                          <Button
                            variant="secondary"
                            size="sm"
                            icon={<CheckCircle2 className="h-3.5 w-3.5 text-[#174C3C]" />}
                            onClick={() => setVerifyTarget(p)}
                          >
                            Confirm
                          </Button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          className="rounded-md p-1.5 text-[#777F79] hover:bg-[#FBEFEF] hover:text-[#A23333]"
                          title="Delete payment record"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <RecordPaymentModal
        open={recordOpen}
        onClose={() => setRecordOpen(false)}
        onSaved={() => void loadData()}
        tenants={tenants}
      />

      <ConfirmPaymentModal
        payment={verifyTarget}
        onClose={() => setVerifyTarget(null)}
        onUpdated={() => void loadData()}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        title="Delete Payment Entry"
        description={`Delete ${formatINR(deleteTarget?.amount ?? 0)} payment from ${deleteTarget?.tenant_name ?? ''}? Their remaining rent balance will be recalculated immediately.`}
        confirmLabel="Delete Payment"
        loading={deleting}
      />
    </div>
  );
}
