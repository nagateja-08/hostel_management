import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CreditCard,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { roomsApi, settingsApi, tenantsApi } from '../api/endpoints';
import { extractErrorMessage } from '../api/client';
import { RecordPaymentModal } from '../components/modals/RecordPaymentModal';
import { TenantFormModal } from '../components/modals/TenantFormModal';
import { Badge, statusToTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { PageSkeleton } from '../components/ui/Skeleton';
import { useToast } from '../context/ToastContext';
import type { PropertySettings, Room, Tenant } from '../types';
import { formatDate, formatINR, formatPhoneIN } from '../utils/format';

export function TenantsPage() {
  const { showToast } = useToast();

  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [allTenants, setAllTenants] = useState<Tenant[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [settings, setSettings] = useState<PropertySettings | null>(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [roomFilter, setRoomFilter] = useState<number | ''>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Tenant | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [paymentTarget, setPaymentTarget] = useState<Tenant | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [filteredRes, fullRes, roomsRes, settingsRes] = await Promise.all([
        tenantsApi.list({
          search: search.trim() || undefined,
          room_id: roomFilter,
          status: statusFilter,
        }),
        tenantsApi.list({ status: 'all' }),
        roomsApi.list(),
        settingsApi.get(),
      ]);
      setTenants(filteredRes);
      setAllTenants(fullRes);
      setRooms(roomsRes);
      setSettings(settingsRes);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load tenants'), { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [search, roomFilter, statusFilter, showToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await tenantsApi.remove(deleteTarget.id);
      showToast(`${deleteTarget.full_name} removed from directory`);
      setDeleteTarget(null);
      void loadData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to delete tenant'), { variant: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return <PageSkeleton />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tenants"
        subtitle="Manage residents and their rental information."
        actions={
          <Button
            variant="primary"
            icon={<Plus className="h-3.5 w-3.5" />}
            onClick={() => {
              setEditingTenant(null);
              setFormOpen(true);
            }}
          >
            Add Tenant
          </Button>
        }
      />

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-lg border border-[#E7EAE6] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#777F79]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, email, room..."
              className="h-9 w-full rounded-md border border-[#DCE0DA] bg-[#F8F9F6] pl-8 pr-3 text-[13px] text-[#202522] placeholder:text-[#777F79] focus:border-[#174C3C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
            />
          </div>

          <select
            value={roomFilter}
            onChange={(e) => setRoomFilter(e.target.value ? Number(e.target.value) : '')}
            aria-label="Filter by room"
            className="h-9 rounded-md border border-[#DCE0DA] bg-white px-2.5 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
          >
            <option value="">All Rooms</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                Room {r.room_number} ({r.occupied_beds}/{r.capacity})
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
            aria-label="Filter by status"
            className="h-9 rounded-md border border-[#DCE0DA] bg-white px-2.5 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Residents</option>
            <option value="inactive">Inactive / Vacated</option>
          </select>
        </div>

        <div className="text-[12px] text-[#777F79] tabular-nums whitespace-nowrap">
          Showing <strong className="text-[#202522]">{tenants.length}</strong> of{' '}
          {allTenants.length} residents
        </div>
      </div>

      {/* Table */}
      {tenants.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No residents found"
          description={
            search || roomFilter || statusFilter !== 'all'
              ? 'Try clearing your search or room filters.'
              : 'Add your first PG resident to start tracking monthly rent and payments.'
          }
          action={
            <Button
              variant="primary"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => {
                setEditingTenant(null);
                setFormOpen(true);
              }}
            >
              Add Tenant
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
                  <th className="px-3 py-2.5">Contact</th>
                  <th className="px-3 py-2.5">Room Number</th>
                  <th className="px-3 py-2.5">Monthly Rent</th>
                  <th className="px-3 py-2.5">Joining Date</th>
                  <th className="px-3 py-2.5">Payment Status</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EAE6] text-[13px]">
                {tenants.map((t) => (
                  <tr key={t.id} className="hover:bg-[#FAFBF9] transition-colors">
                    <td className="py-3 pl-5 pr-3">
                      <Link
                        to={`/tenants/${t.id}`}
                        className="font-medium text-[#202522] hover:text-[#174C3C] hover:underline"
                      >
                        {t.full_name}
                      </Link>
                      {t.status === 'inactive' && (
                        <span className="ml-2 rounded bg-[#F4F6F3] px-1.5 py-0.5 text-[10.5px] font-medium text-[#777F79]">
                          Inactive
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="text-[#202522] tabular-nums">{formatPhoneIN(t.phone)}</div>
                      {t.email && <div className="text-[11.5px] text-[#777F79]">{t.email}</div>}
                    </td>
                    <td className="px-3 py-3 tabular-nums">
                      {t.room_number !== '-' ? (
                        <span className="inline-flex items-center rounded border border-[#E7EAE6] bg-[#F8F9F6] px-2 py-0.5 text-[12px] font-medium text-[#202522]">
                          Room {t.room_number}
                        </span>
                      ) : (
                        <span className="text-[#777F79]">Unassigned</span>
                      )}
                    </td>
                    <td className="px-3 py-3 tabular-nums">
                      <div className="font-medium text-[#202522]">{formatINR(t.monthly_rent)}</div>
                      {t.current_month_balance > 0 && t.status === 'active' && (
                        <div className="text-[11px] text-[#777F79]">
                          Due {formatINR(t.current_month_balance)}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-[#525A54] tabular-nums whitespace-nowrap">
                      {formatDate(t.joining_date)}
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={statusToTone(t.current_payment_status)} dot>
                        {t.current_payment_status}
                      </Badge>
                    </td>
                    <td className="py-3 pl-3 pr-5">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          to={`/tenants/${t.id}`}
                          className="rounded-md p-1.5 text-[#525A54] hover:bg-[#F0F3EE] hover:text-[#174C3C] transition-colors"
                          title="View tenant ledger"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setPaymentTarget(t)}
                          className="rounded-md p-1.5 text-[#525A54] hover:bg-[#EAF3ED] hover:text-[#174C3C] transition-colors"
                          title="Record payment"
                        >
                          <CreditCard className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTenant(t);
                            setFormOpen(true);
                          }}
                          className="rounded-md p-1.5 text-[#525A54] hover:bg-[#F0F3EE] hover:text-[#202522] transition-colors"
                          title="Edit tenant"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(t)}
                          className="rounded-md p-1.5 text-[#777F79] hover:bg-[#FBEFEF] hover:text-[#A23333] transition-colors"
                          title="Delete tenant"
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

      <TenantFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingTenant(null);
        }}
        onSaved={() => void loadData()}
        rooms={rooms}
        settings={settings}
        editingTenant={editingTenant}
      />

      <RecordPaymentModal
        open={Boolean(paymentTarget)}
        onClose={() => setPaymentTarget(null)}
        onSaved={() => void loadData()}
        tenants={allTenants}
        initialTenantId={paymentTarget?.id}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        title="Delete Resident Record"
        description={`Are you sure you want to permanently remove ${deleteTarget?.full_name ?? ''} and all of their payment history? To keep historical payment records, consider editing status to Inactive instead.`}
        confirmLabel="Delete Tenant"
        loading={deleting}
      />
    </div>
  );
}
