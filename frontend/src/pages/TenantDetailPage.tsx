import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  MessageSquare,
  Pencil,
  Phone,
  Mail,
} from 'lucide-react';
import { roomsApi, settingsApi, tenantsApi } from '../api/endpoints';
import { extractErrorMessage } from '../api/client';
import { ConfirmPaymentModal } from '../components/modals/ConfirmPaymentModal';
import { RecordPaymentModal } from '../components/modals/RecordPaymentModal';
import { TenantFormModal } from '../components/modals/TenantFormModal';
import { WhatsAppReminderModal } from '../components/modals/WhatsAppReminderModal';
import { Badge, statusToTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { PageSkeleton } from '../components/ui/Skeleton';
import { useToast } from '../context/ToastContext';
import type {
  Payment,
  PendingRentItem,
  PropertySettings,
  Room,
  Tenant,
  TenantDetail,
} from '../types';
import {
  formatDate,
  formatINR,
  formatMonthLabel,
  formatPaymentMethod,
  formatPaymentStatusLabel,
  formatPhoneIN,
} from '../utils/format';

export function TenantDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [detail, setDetail] = useState<TenantDetail | null>(null);
  const [allTenants, setAllTenants] = useState<Tenant[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [settings, setSettings] = useState<PropertySettings | null>(null);
  const [loading, setLoading] = useState(true);

  const [editOpen, setEditOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [payMonth, setPayMonth] = useState<string | undefined>(undefined);
  const [payAmount, setPayAmount] = useState<number | undefined>(undefined);
  const [verifyTarget, setVerifyTarget] = useState<Payment | null>(null);
  const [reminderItem, setReminderItem] = useState<PendingRentItem | null>(null);

  const tenantId = Number(id);

  const loadData = useCallback(async () => {
    if (!tenantId) return;
    try {
      const [dRes, tRes, rRes, sRes] = await Promise.all([
        tenantsApi.getDetail(tenantId),
        tenantsApi.list(),
        roomsApi.list(),
        settingsApi.get(),
      ]);
      setDetail(dRes);
      setAllTenants(tRes);
      setRooms(rRes);
      setSettings(sRes);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Resident not found'), { variant: 'error' });
      navigate('/tenants');
    } finally {
      setLoading(false);
    }
  }, [tenantId, navigate, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (loading || !detail) {
    return <PageSkeleton />;
  }

  const openReminderForBalance = () => {
    const dueLabel = detail.due_date ? formatDate(detail.due_date) : 'the due date';
    const upi = settings?.upi_id || 'property UPI';
    const prop = settings?.property_name || 'PG Residency';
    setReminderItem({
      tenant_id: detail.id,
      tenant_name: detail.full_name,
      phone: detail.phone,
      room_id: detail.room_id,
      room_number: detail.room_number,
      billing_month: detail.current_month,
      month_label: formatMonthLabel(detail.current_month),
      monthly_rent: detail.current_month_expected,
      amount_paid: detail.current_month_paid,
      outstanding_balance: detail.current_month_balance,
      due_date: detail.due_date || detail.joining_date,
      overdue_days: detail.overdue_days,
      status:
        detail.current_payment_status === 'Partially Paid'
          ? 'Partially Paid'
          : detail.overdue_days > 0
            ? 'Overdue'
            : 'Pending',
      last_reminded_at: null,
      suggested_message: `Hi ${detail.full_name}, gentle reminder from ${prop}: your rent balance of ${formatINR(detail.current_month_balance)} for Room ${detail.room_number} (${formatMonthLabel(detail.current_month)}) was due on ${dueLabel}. Please pay via UPI (${upi}) and share confirmation.`,
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/tenants"
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#777F79] hover:text-[#174C3C] mb-1.5"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Tenants</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-[#202522]">
              {detail.full_name}
            </h1>
            <Badge tone={detail.status === 'active' ? 'green' : 'neutral'} dot>
              {detail.status === 'active' ? 'Active Resident' : 'Inactive'}
            </Badge>
            <Badge tone={statusToTone(detail.current_payment_status)}>
              {detail.current_payment_status}
            </Badge>
            <Badge tone={detail.portal_active ? 'green' : 'neutral'}>
              {detail.portal_active ? 'Portal Active' : 'Portal Disabled'}
            </Badge>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-[#777F79]">
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Phone className="h-3.5 w-3.5" /> {formatPhoneIN(detail.phone)}
            </span>
            {detail.email && (
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3.5 w-3.5" /> {detail.email}
              </span>
            )}
            <span>Room {detail.room_number}</span>
            <span className="tabular-nums">Joined {formatDate(detail.joining_date)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {detail.current_month_balance > 0 && (
            <Button
              variant="secondary"
              icon={<MessageSquare className="h-3.5 w-3.5 text-[#174C3C]" />}
              onClick={openReminderForBalance}
            >
              Send Reminder
            </Button>
          )}
          <Button
            variant="secondary"
            icon={<Pencil className="h-3.5 w-3.5" />}
            onClick={() => setEditOpen(true)}
          >
            Edit Profile
          </Button>
          <Button
            variant="primary"
            icon={<CreditCard className="h-3.5 w-3.5" />}
            onClick={() => {
              setPayMonth(detail.current_month);
              setPayAmount(
                detail.current_month_balance > 0
                  ? detail.current_month_balance
                  : detail.monthly_rent
              );
              setPayOpen(true);
            }}
          >
            Record Payment
          </Button>
        </div>
      </div>

      {/* Key metrics */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-[#E7EAE6] bg-white px-4 py-3.5">
          <div className="text-[12px] text-[#777F79]">Monthly Rent</div>
          <div className="mt-1 text-[22px] font-semibold text-[#202522] tabular-nums">
            {formatINR(detail.monthly_rent)}
          </div>
          <div className="mt-0.5 text-[11.5px] text-[#777F79] tabular-nums">
            Due on {detail.rent_due_day}th of every month
          </div>
        </div>

        <div className="rounded-lg border border-[#E7EAE6] bg-white px-4 py-3.5">
          <div className="text-[12px] text-[#777F79]">
            Paid ({formatMonthLabel(detail.current_month)})
          </div>
          <div className="mt-1 text-[22px] font-semibold text-[#174C3C] tabular-nums">
            {formatINR(detail.current_month_paid)}
          </div>
          <div className="mt-0.5 text-[11.5px] text-[#777F79] tabular-nums">
            Of {formatINR(detail.current_month_expected)} expected
          </div>
        </div>

        <div className="rounded-lg border border-[#E7EAE6] bg-white px-4 py-3.5">
          <div className="text-[12px] text-[#777F79]">Current Outstanding</div>
          <div
            className={`mt-1 text-[22px] font-semibold tabular-nums ${
              detail.current_month_balance > 0 ? 'text-[#A23333]' : 'text-[#174C3C]'
            }`}
          >
            {formatINR(detail.current_month_balance)}
          </div>
          <div className="mt-0.5 text-[11.5px] text-[#777F79] tabular-nums">
            {detail.overdue_days > 0
              ? `${detail.overdue_days} days overdue`
              : detail.current_month_balance === 0
                ? 'Fully settled'
                : 'Due soon'}
          </div>
        </div>

        <div className="rounded-lg border border-[#E7EAE6] bg-white px-4 py-3.5">
          <div className="text-[12px] text-[#777F79]">Security Deposit Held</div>
          <div className="mt-1 text-[22px] font-semibold text-[#202522] tabular-nums">
            {formatINR(detail.security_deposit)}
          </div>
          <div className="mt-0.5 truncate text-[11.5px] text-[#777F79]">
            {detail.emergency_contact || 'No emergency contact'}
          </div>
        </div>
      </div>

      {/* Monthly ledger + Payments */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-lg border border-[#E7EAE6] bg-white overflow-hidden">
          <div className="border-b border-[#E7EAE6] px-5 py-3.5">
            <h2 className="text-[15.5px] font-semibold text-[#202522]">Monthly Rent Ledger</h2>
            <p className="text-[12px] text-[#777F79]">
              Month-by-month expected rent, confirmed credits, and remaining balance
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E7EAE6] bg-[#F8F9F6] text-[11px] font-semibold uppercase tracking-wider text-[#777F79]">
                  <th className="py-2.5 pl-5 pr-2">Month</th>
                  <th className="px-2 py-2.5">Expected</th>
                  <th className="px-2 py-2.5">Paid</th>
                  <th className="px-2 py-2.5">Balance</th>
                  <th className="py-2.5 pl-2 pr-5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EAE6] text-[12.5px]">
                {detail.monthly_ledger.map((row) => (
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
                    <td className="px-2 py-2.5 font-medium text-[#202522] tabular-nums">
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

        <div className="lg:col-span-7 rounded-lg border border-[#E7EAE6] bg-white overflow-hidden">
          <div className="border-b border-[#E7EAE6] px-5 py-3.5">
            <h2 className="text-[15.5px] font-semibold text-[#202522]">Payment History</h2>
            <p className="text-[12px] text-[#777F79]">
              Every installment recorded for this resident
            </p>
          </div>
          {detail.payments.length === 0 ? (
            <div className="px-5 py-10 text-center text-[13px] text-[#777F79]">
              No payment transactions recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E7EAE6] bg-[#F8F9F6] text-[11px] font-semibold uppercase tracking-wider text-[#777F79]">
                    <th className="py-2.5 pl-5 pr-2">Date</th>
                    <th className="px-2 py-2.5">Month</th>
                    <th className="px-2 py-2.5">Amount</th>
                    <th className="px-2 py-2.5">Method & Ref</th>
                    <th className="py-2.5 pl-2 pr-5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7EAE6] text-[12.5px]">
                  {detail.payments.map((p) => (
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
                        <div className="inline-flex items-center gap-2">
                          <Badge tone={statusToTone(p.status)} dot>
                            {formatPaymentStatusLabel(p.status)}
                          </Badge>
                          {p.status === 'pending_verification' && (
                            <button
                              type="button"
                              onClick={() => setVerifyTarget(p)}
                              className="inline-flex items-center gap-1 rounded border border-[#CFE2D5] bg-[#EAF3ED] px-2 py-0.5 text-[11px] font-medium text-[#174C3C] hover:bg-[#DCECE1]"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Verify
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <TenantFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSaved={() => void loadData()}
        rooms={rooms}
        settings={settings}
        editingTenant={detail}
      />

      <RecordPaymentModal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        onSaved={() => void loadData()}
        tenants={allTenants}
        initialTenantId={detail.id}
        initialMonth={payMonth}
        initialAmount={payAmount}
      />

      <ConfirmPaymentModal
        payment={verifyTarget}
        onClose={() => setVerifyTarget(null)}
        onUpdated={() => void loadData()}
      />

      <WhatsAppReminderModal
        item={reminderItem}
        onClose={() => setReminderItem(null)}
        onSent={() => void loadData()}
      />
    </div>
  );
}
