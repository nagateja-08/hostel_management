import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  MessageSquare,
  Plus,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { dashboardApi, roomsApi, settingsApi, tenantsApi } from '../api/endpoints';
import { extractErrorMessage } from '../api/client';
import { RecordPaymentModal } from '../components/modals/RecordPaymentModal';
import { TenantFormModal } from '../components/modals/TenantFormModal';
import { WhatsAppReminderModal } from '../components/modals/WhatsAppReminderModal';
import { Badge, statusToTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { PageSkeleton } from '../components/ui/Skeleton';
import { useAuth } from '../context/AuthContext';
import type {
  DashboardSummary,
  PendingRentItem,
  PropertySettings,
  Room,
  Tenant,
} from '../types';
import {
  formatDate,
  formatINR,
  formatPaymentMethod,
  formatPaymentStatusLabel,
  getCurrentBillingMonth,
  getRecentMonthOptions,
  getTimeGreeting,
} from '../utils/format';

export function DashboardPage() {
  const { owner } = useAuth();
  const monthOptions = useMemo(() => getRecentMonthOptions(12), []);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentBillingMonth());
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [settings, setSettings] = useState<PropertySettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentPresetTenantId, setPaymentPresetTenantId] = useState<number | undefined>(undefined);
  const [paymentPresetAmount, setPaymentPresetAmount] = useState<number | undefined>(undefined);
  const [tenantModalOpen, setTenantModalOpen] = useState(false);
  const [reminderTarget, setReminderTarget] = useState<PendingRentItem | null>(null);

  const loadData = useCallback(async () => {
    setError('');
    try {
      const [dashRes, tenantsRes, roomsRes, settingsRes] = await Promise.all([
        dashboardApi.getSummary(selectedMonth),
        tenantsApi.list(),
        roomsApi.list(),
        settingsApi.get(),
      ]);
      setSummary(dashRes);
      setTenants(tenantsRes);
      setRooms(roomsRes);
      setSettings(settingsRes);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load dashboard'));
    } finally {
      setLoading(false);
    }
  }, [selectedMonth]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (loading && !summary) {
    return <PageSkeleton />;
  }

  if (error && !summary) {
    return (
      <div className="rounded-lg border border-[#F1CECE] bg-[#FBEFEF] p-5 text-[13.5px] text-[#A23333]">
        {error}
      </div>
    );
  }

  if (!summary) return null;

  const firstName = owner?.full_name.split(' ')[0] || 'Owner';
  const totalStatusCount = summary.status_breakdown.reduce((acc, s) => acc + s.count, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${getTimeGreeting()}, ${firstName}`}
        subtitle="Here's what's happening with your property today."
        actions={
          <>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Select billing month"
              className="h-9 rounded-md border border-[#DCE0DA] bg-white px-2.5 text-[13px] font-medium text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
            >
              {monthOptions.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            <Button
              variant="secondary"
              icon={<UserPlus className="h-3.5 w-3.5" />}
              onClick={() => setTenantModalOpen(true)}
            >
              Add Tenant
            </Button>
            <Button
              variant="primary"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => {
                setPaymentPresetTenantId(undefined);
                setPaymentPresetAmount(undefined);
                setPaymentModalOpen(true);
              }}
            >
              Record Payment
            </Button>
          </>
        }
      />

      {summary.pending_verification_count > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F3DFB8] bg-[#FDF6E9] px-4 py-2.5 text-[13px]">
          <div className="flex items-center gap-2 text-[#7D530E]">
            <ShieldAlert className="h-4 w-4 shrink-0 text-[#D99A32]" />
            <span>
              <strong>{summary.pending_verification_count}</strong> UPI payment{' '}
              {summary.pending_verification_count === 1 ? 'entry is' : 'entries are'} awaiting your
              bank credit confirmation before reducing resident balances.
            </span>
          </div>
          <Link
            to="/payments?status=pending_verification"
            className="text-[12.5px] font-semibold text-[#9C6A15] hover:underline"
          >
            Review in Payments →
          </Link>
        </div>
      )}

      {/* Four compact financial KPI metrics */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-[#E7EAE6] bg-white px-4 py-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-[#777F79]">Expected Rent</span>
            <span className="h-2 w-2 rounded-full bg-[#9AA49D]" />
          </div>
          <div className="mt-1.5 text-[24px] font-semibold tracking-[-0.02em] text-[#202522] tabular-nums leading-tight">
            {formatINR(summary.expected_rent)}
          </div>
          <p className="mt-1 text-[12px] text-[#777F79] tabular-nums">
            For {summary.selected_month_label} billing cycle
          </p>
        </div>

        <div className="rounded-lg border border-[#E7EAE6] bg-white px-4 py-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-[#777F79]">Collected Rent</span>
            <span className="h-2 w-2 rounded-full bg-[#174C3C]" />
          </div>
          <div className="mt-1.5 text-[24px] font-semibold tracking-[-0.02em] text-[#174C3C] tabular-nums leading-tight">
            {formatINR(summary.collected_rent)}
          </div>
          <p className="mt-1 text-[12px] text-[#777F79] tabular-nums">
            <span className="font-medium text-[#174C3C]">{summary.collection_rate}%</span> of
            expected rent received
          </p>
        </div>

        <div className="rounded-lg border border-[#E7EAE6] bg-white px-4 py-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-[#777F79]">Outstanding Rent</span>
            <span
              className={`h-2 w-2 rounded-full ${
                summary.overdue_tenants_count > 0
                  ? 'bg-[#C94C4C]'
                  : summary.outstanding_rent > 0
                    ? 'bg-[#D99A32]'
                    : 'bg-[#174C3C]'
              }`}
            />
          </div>
          <div className="mt-1.5 text-[24px] font-semibold tracking-[-0.02em] text-[#202522] tabular-nums leading-tight">
            {formatINR(summary.outstanding_rent)}
          </div>
          <p className="mt-1 text-[12px] text-[#777F79] tabular-nums">
            {summary.overdue_tenants_count > 0 ? (
              <span className="font-medium text-[#A23333]">
                {summary.overdue_tenants_count} resident
                {summary.overdue_tenants_count === 1 ? '' : 's'} overdue
              </span>
            ) : (
              'No overdue balances'
            )}
          </p>
        </div>

        <div className="rounded-lg border border-[#E7EAE6] bg-white px-4 py-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-[#777F79]">Total Active Tenants</span>
            <span className="h-2 w-2 rounded-full bg-[#174C3C]" />
          </div>
          <div className="mt-1.5 text-[24px] font-semibold tracking-[-0.02em] text-[#202522] tabular-nums leading-tight">
            {summary.active_tenants}
          </div>
          <p className="mt-1 text-[12px] text-[#777F79] tabular-nums">
            {summary.occupied_beds}/{summary.total_beds} beds occupied ({summary.occupancy_rate}%)
          </p>
        </div>
      </section>

      {/* Main two-column section: Collection chart & Status breakdown */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7 min-w-0 rounded-lg border border-[#E7EAE6] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-[16px] font-semibold text-[#202522]">
                Monthly Rent Collection
              </h2>
              <p className="text-[12px] text-[#777F79]">
                Actual collected vs expected rent across the last 6 months
              </p>
            </div>
            <div className="flex items-center gap-4 text-[12px] text-[#525A54]">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#DCE3DE]" />
                Expected
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#174C3C]" />
                Collected
              </span>
            </div>
          </div>

          <div className="h-[240px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" debounce={50}>
              <BarChart
                data={summary.monthly_series}
                margin={{ top: 6, right: 8, left: 0, bottom: 0 }}
                barGap={4}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ECEFEA" />
                <XAxis
                  dataKey="month_label"
                  tick={{ fill: '#777F79', fontSize: 12 }}
                  axisLine={{ stroke: '#E7EAE6' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#777F79', fontSize: 11.5 }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                  tickFormatter={(v: number) =>
                    v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`
                  }
                />
                <Tooltip
                  cursor={{ fill: '#F5F7F4' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E7EAE6',
                    borderRadius: '6px',
                    fontSize: '12px',
                    boxShadow: '0 4px 12px rgba(32,37,34,0.08)',
                  }}
                  formatter={(value: number, name: string) => [
                    formatINR(value),
                    name === 'expected_rent' ? 'Expected Rent' : 'Collected Rent',
                  ]}
                />
                <Bar
                  dataKey="expected_rent"
                  fill="#DCE3DE"
                  radius={[3, 3, 0, 0]}
                  maxBarSize={24}
                />
                <Bar
                  dataKey="collected_rent"
                  fill="#174C3C"
                  radius={[3, 3, 0, 0]}
                  maxBarSize={24}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-lg border border-[#E7EAE6] bg-white p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-[16px] font-semibold text-[#202522]">
                  Payment Status Breakdown
                </h2>
                <p className="text-[12px] text-[#777F79]">
                  {summary.selected_month_label} resident collection progress
                </p>
              </div>
              <span className="text-[13px] font-semibold text-[#174C3C] tabular-nums">
                {summary.collection_rate}%
              </span>
            </div>

            {/* Compact stacked progress bar */}
            <div className="mt-4">
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#EEF1EC]">
                {summary.status_breakdown.map((item) => {
                  const color =
                    item.status === 'Paid'
                      ? 'bg-[#174C3C]'
                      : item.status === 'Partially Paid'
                        ? 'bg-[#D99A32]'
                        : 'bg-[#C94C4C]';
                  return (
                    <div
                      key={item.status}
                      style={{ width: `${item.percentage}%` }}
                      className={`${color} transition-all`}
                      title={`${item.status}: ${item.count} residents`}
                    />
                  );
                })}
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[11.5px] text-[#777F79] tabular-nums">
                <span>{totalStatusCount} billed residents</span>
                <span>
                  {formatINR(summary.collected_rent)} of {formatINR(summary.expected_rent)}
                </span>
              </div>
            </div>

            {/* Clean breakdown rows */}
            <div className="mt-4 divide-y divide-[#E7EAE6] border-t border-[#E7EAE6]">
              {summary.status_breakdown.map((item) => {
                const dotColor =
                  item.status === 'Paid'
                    ? 'bg-[#174C3C]'
                    : item.status === 'Partially Paid'
                      ? 'bg-[#D99A32]'
                      : 'bg-[#C94C4C]';
                return (
                  <div
                    key={item.status}
                    className="flex items-center justify-between py-3 text-[13px]"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={`h-2.5 w-2.5 rounded-sm ${dotColor}`} />
                      <div>
                        <div className="font-medium text-[#202522]">{item.status}</div>
                        <div className="text-[11.5px] text-[#777F79] tabular-nums">
                          {item.count} resident{item.count === 1 ? '' : 's'} ({item.percentage}%)
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold text-[#202522] tabular-nums">
                        {formatINR(item.amount)}
                      </div>
                      <div className="text-[11px] text-[#777F79]">
                        {item.status === 'Paid' ? 'Collected' : 'Remaining'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-[#E7EAE6] pt-3 text-[12px]">
            <span className="text-[#777F79]">Need to follow up on balances?</span>
            <Link
              to="/pending-rent"
              className="inline-flex items-center gap-1 font-medium text-[#174C3C] hover:underline"
            >
              <span>Pending Rent</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Bottom section: Recent Transactions + Pending Rent */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Recent Transactions */}
        <div className="lg:col-span-7 rounded-lg border border-[#E7EAE6] bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E7EAE6] px-5 py-3.5">
            <div>
              <h2 className="text-[16px] font-semibold text-[#202522]">Recent Transactions</h2>
              <p className="text-[12px] text-[#777F79]">
                Latest UPI, cash, and bank transfer receipts
              </p>
            </div>
            <Link
              to="/payments"
              className="text-[12.5px] font-medium text-[#174C3C] hover:underline whitespace-nowrap"
            >
              View all transactions
            </Link>
          </div>

          {summary.recent_transactions.length === 0 ? (
            <div className="px-5 py-10 text-center text-[13px] text-[#777F79]">
              No payment transactions recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E7EAE6] bg-[#F8F9F6] text-[11px] font-semibold uppercase tracking-wider text-[#777F79]">
                    <th className="py-2.5 pl-5 pr-3">Tenant</th>
                    <th className="px-3 py-2.5">Room</th>
                    <th className="px-3 py-2.5">Amount</th>
                    <th className="px-3 py-2.5">Method</th>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="py-2.5 pl-3 pr-5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7EAE6] text-[13px]">
                  {summary.recent_transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#FAFBF9] transition-colors">
                      <td className="py-2.5 pl-5 pr-3 font-medium text-[#202522]">
                        <Link
                          to={`/tenants/${tx.tenant_id}`}
                          className="hover:text-[#174C3C] hover:underline"
                        >
                          {tx.tenant_name}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5 text-[#525A54] tabular-nums">{tx.room_number}</td>
                      <td className="px-3 py-2.5 font-medium text-[#202522] tabular-nums">
                        {formatINR(tx.amount)}
                      </td>
                      <td className="px-3 py-2.5 text-[#525A54]">
                        {formatPaymentMethod(tx.payment_method)}
                      </td>
                      <td className="px-3 py-2.5 text-[#777F79] tabular-nums whitespace-nowrap">
                        {formatDate(tx.payment_date)}
                      </td>
                      <td className="py-2.5 pl-3 pr-5 text-right">
                        <Badge tone={statusToTone(tx.status)} dot>
                          {formatPaymentStatusLabel(tx.status)}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pending Rent compact list */}
        <div className="lg:col-span-5 rounded-lg border border-[#E7EAE6] bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E7EAE6] px-5 py-3.5">
            <div>
              <h2 className="text-[16px] font-semibold text-[#202522]">Pending Rent</h2>
              <p className="text-[12px] text-[#777F79]">
                Unpaid & partially paid residents ({summary.selected_month_label})
              </p>
            </div>
            <Link
              to="/pending-rent"
              className="text-[12.5px] font-medium text-[#174C3C] hover:underline whitespace-nowrap"
            >
              Manage all
            </Link>
          </div>

          {summary.pending_rent_items.length === 0 ? (
            <div className="px-5 py-10 text-center text-[13px] text-[#777F79]">
              All residents have settled rent for {summary.selected_month_label}.
            </div>
          ) : (
            <div className="divide-y divide-[#E7EAE6]">
              {summary.pending_rent_items.map((item) => (
                <div
                  key={`${item.tenant_id}-${item.billing_month}`}
                  className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-[#FAFBF9] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/tenants/${item.tenant_id}`}
                        className="truncate text-[13px] font-medium text-[#202522] hover:text-[#174C3C] hover:underline"
                      >
                        {item.tenant_name}
                      </Link>
                      <span className="rounded border border-[#E7EAE6] bg-[#F8F9F6] px-1.5 py-0.5 text-[11px] font-medium text-[#525A54] tabular-nums">
                        Rm {item.room_number}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11.5px] text-[#777F79] tabular-nums">
                      <span>Due {formatDate(item.due_date)}</span>
                      {item.overdue_days > 0 ? (
                        <span className="font-medium text-[#A23333]">
                          · {item.overdue_days}d overdue
                        </span>
                      ) : (
                        <span>· {item.status}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="text-right">
                      <div className="text-[13.5px] font-semibold text-[#202522] tabular-nums">
                        {formatINR(item.outstanding_balance)}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentPresetTenantId(item.tenant_id);
                          setPaymentPresetAmount(item.outstanding_balance);
                          setPaymentModalOpen(true);
                        }}
                        className="text-[11px] font-medium text-[#174C3C] hover:underline"
                      >
                        Record
                      </button>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<MessageSquare className="h-3.5 w-3.5 text-[#174C3C]" />}
                      onClick={() => setReminderTarget(item)}
                      title="Send WhatsApp reminder"
                    >
                      Remind
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <RecordPaymentModal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        onSaved={() => void loadData()}
        tenants={tenants}
        initialTenantId={paymentPresetTenantId}
        initialMonth={selectedMonth}
        initialAmount={paymentPresetAmount}
      />

      <TenantFormModal
        open={tenantModalOpen}
        onClose={() => setTenantModalOpen(false)}
        onSaved={() => void loadData()}
        rooms={rooms}
        settings={settings}
      />

      <WhatsAppReminderModal
        item={reminderTarget}
        onClose={() => setReminderTarget(null)}
        onSent={() => void loadData()}
      />
    </div>
  );
}
