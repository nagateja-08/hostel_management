import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { reportsApi, tenantsApi } from '../api/endpoints';
import { extractErrorMessage } from '../api/client';
import { Badge, statusToTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { PageSkeleton } from '../components/ui/Skeleton';
import { useToast } from '../context/ToastContext';
import type { ReportsResponse, Tenant } from '../types';
import {
  formatDate,
  formatINR,
  formatMonthLabel,
  formatPaymentMethod,
  formatPaymentStatusLabel,
  getCurrentBillingMonth,
  getRecentMonthOptions,
} from '../utils/format';

export function ReportsPage() {
  const { showToast } = useToast();
  const monthOptions = useMemo(() => getRecentMonthOptions(12), []);

  const [selectedMonth, setSelectedMonth] = useState(getCurrentBillingMonth());
  const [tenantIdFilter, setTenantIdFilter] = useState<number | ''>('');
  const [report, setReport] = useState<ReportsResponse | null>(null);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [repRes, tRes] = await Promise.all([
        reportsApi.get({
          month: selectedMonth,
          tenant_id: tenantIdFilter,
        }),
        tenantsApi.list(),
      ]);
      setReport(repRes);
      setTenants(tRes);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load reports'), { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, tenantIdFilter, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleDownload = async (type: 'monthly' | 'outstanding' | 'methods' | 'history') => {
    setDownloading(type);
    try {
      await reportsApi.exportCsv(type, {
        month: selectedMonth,
        tenant_id: tenantIdFilter,
      });
      showToast('CSV report downloaded');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to export report'), { variant: 'error' });
    } finally {
      setDownloading(null);
    }
  };

  if (loading && !report) {
    return <PageSkeleton />;
  }

  if (!report) return null;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports"
        subtitle="Audit monthly collections, overdue aging, payment channel shares, and resident statements."
        actions={
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            aria-label="Report month"
            className="h-9 rounded-md border border-[#DCE0DA] bg-white px-2.5 text-[13px] font-medium text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
          >
            {monthOptions.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        }
      />

      {/* Section 1: Monthly Collection Report */}
      <section className="rounded-lg border border-[#E7EAE6] bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7EAE6] px-5 py-3.5">
          <div>
            <h2 className="text-[16px] font-semibold text-[#202522]">Monthly Collection Report</h2>
            <p className="text-[12px] text-[#777F79]">
              6-month summary of expected rent, confirmed collections, and collection efficiency
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            icon={<Download className="h-3.5 w-3.5" />}
            loading={downloading === 'monthly'}
            onClick={() => void handleDownload('monthly')}
          >
            Download CSV
          </Button>
        </div>

        <div className="grid grid-cols-1 divide-y divide-[#E7EAE6] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          <div className="lg:col-span-5 min-w-0 p-4">
            <div className="h-[220px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" debounce={50}>
                <BarChart data={report.monthly_report} margin={{ top: 8, right: 6, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ECEFEA" />
                  <XAxis
                    dataKey="month_label"
                    tick={{ fill: '#777F79', fontSize: 11.5 }}
                    axisLine={{ stroke: '#E7EAE6' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#777F79', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={48}
                    tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E7EAE6',
                      borderRadius: '6px',
                      fontSize: '12px',
                    }}
                    formatter={(val: number, name: string) => [
                      formatINR(val),
                      name === 'expected_rent' ? 'Expected' : 'Collected',
                    ]}
                  />
                  <Bar dataKey="expected_rent" fill="#DCE3DE" radius={[3, 3, 0, 0]} maxBarSize={18} />
                  <Bar dataKey="collected_rent" fill="#174C3C" radius={[3, 3, 0, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-7 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E7EAE6] bg-[#F8F9F6] text-[11px] font-semibold uppercase tracking-wider text-[#777F79]">
                  <th className="py-2.5 pl-5 pr-2">Month</th>
                  <th className="px-2 py-2.5">Residents</th>
                  <th className="px-2 py-2.5">Expected</th>
                  <th className="px-2 py-2.5">Collected</th>
                  <th className="px-2 py-2.5">Outstanding</th>
                  <th className="py-2.5 pl-2 pr-5 text-right">Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EAE6] text-[12.5px]">
                {report.monthly_report.map((row) => (
                  <tr key={row.billing_month} className="hover:bg-[#FAFBF9]">
                    <td className="py-2.5 pl-5 pr-2 font-medium text-[#202522]">
                      {row.month_label}
                    </td>
                    <td className="px-2 py-2.5 text-[#525A54] tabular-nums">
                      {row.active_residents}
                    </td>
                    <td className="px-2 py-2.5 text-[#525A54] tabular-nums">
                      {formatINR(row.expected_rent)}
                    </td>
                    <td className="px-2 py-2.5 font-medium text-[#174C3C] tabular-nums">
                      {formatINR(row.collected_rent)}
                    </td>
                    <td className="px-2 py-2.5 text-[#202522] tabular-nums">
                      {formatINR(row.outstanding_rent)}
                    </td>
                    <td className="py-2.5 pl-2 pr-5 text-right font-semibold text-[#202522] tabular-nums">
                      {row.collection_rate}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Section 2 & 3: Payment Method Distribution + Outstanding Rent Report */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="lg:col-span-5 rounded-lg border border-[#E7EAE6] bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E7EAE6] px-5 py-3.5">
            <div>
              <h2 className="text-[16px] font-semibold text-[#202522]">
                Payment Method Distribution
              </h2>
              <p className="text-[12px] text-[#777F79]">
                Confirmed receipts for {formatMonthLabel(selectedMonth)}
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              icon={<Download className="h-3.5 w-3.5" />}
              loading={downloading === 'methods'}
              onClick={() => void handleDownload('methods')}
            >
              CSV
            </Button>
          </div>

          <div className="p-5 space-y-4">
            {report.payment_methods.map((m) => (
              <div key={m.payment_method} className="space-y-1.5">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="font-medium text-[#202522]">{m.label}</span>
                  <span className="tabular-nums text-[#202522]">
                    <strong>{formatINR(m.total_amount)}</strong>{' '}
                    <span className="text-[11.5px] text-[#777F79]">
                      ({m.share_percentage}% · {m.transaction_count} txns)
                    </span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#EEF1EC]">
                  <div
                    className="h-full rounded-full bg-[#174C3C] transition-all"
                    style={{ width: `${m.share_percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-7 rounded-lg border border-[#E7EAE6] bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E7EAE6] px-5 py-3.5">
            <div>
              <h2 className="text-[16px] font-semibold text-[#202522]">Outstanding Rent Report</h2>
              <p className="text-[12px] text-[#777F79]">
                Open balances for {formatMonthLabel(selectedMonth)}
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              icon={<Download className="h-3.5 w-3.5" />}
              loading={downloading === 'outstanding'}
              onClick={() => void handleDownload('outstanding')}
            >
              Download CSV
            </Button>
          </div>

          {report.outstanding_report.length === 0 ? (
            <div className="px-5 py-10 text-center text-[13px] text-[#777F79]">
              No outstanding balances for {formatMonthLabel(selectedMonth)}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E7EAE6] bg-[#F8F9F6] text-[11px] font-semibold uppercase tracking-wider text-[#777F79]">
                    <th className="py-2.5 pl-5 pr-2">Resident</th>
                    <th className="px-2 py-2.5">Room</th>
                    <th className="px-2 py-2.5">Paid</th>
                    <th className="px-2 py-2.5">Balance</th>
                    <th className="py-2.5 pl-2 pr-5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7EAE6] text-[12.5px]">
                  {report.outstanding_report.map((row) => (
                    <tr key={row.tenant_id} className="hover:bg-[#FAFBF9]">
                      <td className="py-2.5 pl-5 pr-2 font-medium text-[#202522]">
                        {row.tenant_name}
                      </td>
                      <td className="px-2 py-2.5 text-[#525A54] tabular-nums">
                        {row.room_number}
                      </td>
                      <td className="px-2 py-2.5 text-[#174C3C] tabular-nums">
                        {formatINR(row.amount_paid)}
                      </td>
                      <td className="px-2 py-2.5 font-semibold text-[#202522] tabular-nums">
                        {formatINR(row.outstanding_balance)}
                      </td>
                      <td className="py-2.5 pl-2 pr-5 text-right">
                        <Badge tone={statusToTone(row.status)}>
                          {row.overdue_days > 0 ? `Overdue ${row.overdue_days}d` : row.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Section 4: Tenant Payment History */}
      <section className="rounded-lg border border-[#E7EAE6] bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7EAE6] px-5 py-3.5">
          <div>
            <h2 className="text-[16px] font-semibold text-[#202522]">Tenant Payment History</h2>
            <p className="text-[12px] text-[#777F79]">
              Chronological payment statement across all residents or filtered by one resident
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={tenantIdFilter}
              onChange={(e) => setTenantIdFilter(e.target.value ? Number(e.target.value) : '')}
              aria-label="Filter payment history by tenant"
              className="h-8 rounded-md border border-[#DCE0DA] bg-white px-2.5 text-[12.5px] text-[#202522] focus:border-[#174C3C] focus:outline-none"
            >
              <option value="">All Residents</option>
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.full_name} (Room {t.room_number})
                </option>
              ))}
            </select>
            <Button
              variant="secondary"
              size="sm"
              icon={<Download className="h-3.5 w-3.5" />}
              loading={downloading === 'history'}
              onClick={() => void handleDownload('history')}
            >
              Download CSV
            </Button>
          </div>
        </div>

        {report.tenant_history.length === 0 ? (
          <div className="px-5 py-10 text-center text-[13px] text-[#777F79]">
            No payment records found for the selected filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E7EAE6] bg-[#F8F9F6] text-[11px] font-semibold uppercase tracking-wider text-[#777F79]">
                  <th className="py-2.5 pl-5 pr-3">Payment Date</th>
                  <th className="px-3 py-2.5">Tenant</th>
                  <th className="px-3 py-2.5">Room</th>
                  <th className="px-3 py-2.5">Billing Month</th>
                  <th className="px-3 py-2.5">Amount</th>
                  <th className="px-3 py-2.5">Method</th>
                  <th className="px-3 py-2.5">Reference</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EAE6] text-[12.5px]">
                {report.tenant_history.slice(0, 25).map((p) => (
                  <tr key={p.id} className="hover:bg-[#FAFBF9]">
                    <td className="py-2.5 pl-5 pr-3 text-[#525A54] tabular-nums whitespace-nowrap">
                      {formatDate(p.payment_date)}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-[#202522]">{p.tenant_name}</td>
                    <td className="px-3 py-2.5 text-[#525A54] tabular-nums">{p.room_number}</td>
                    <td className="px-3 py-2.5 text-[#525A54]">
                      {formatMonthLabel(p.billing_month)}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-[#202522] tabular-nums">
                      {formatINR(p.amount)}
                    </td>
                    <td className="px-3 py-2.5 text-[#525A54]">
                      {formatPaymentMethod(p.payment_method)}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11.5px] text-[#777F79]">
                      {p.transaction_reference || '—'}
                    </td>
                    <td className="py-2.5 pl-3 pr-5 text-right">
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
      </section>
    </div>
  );
}
