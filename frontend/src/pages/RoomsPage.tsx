import { useCallback, useEffect, useState } from 'react';
import {
  BedDouble,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { roomsApi, settingsApi, tenantsApi } from '../api/endpoints';
import { extractErrorMessage } from '../api/client';
import { RoomFormModal } from '../components/modals/RoomFormModal';
import { RoomOccupancyModal } from '../components/modals/RoomOccupancyModal';
import { TenantFormModal } from '../components/modals/TenantFormModal';
import { Badge, statusToTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { PageSkeleton } from '../components/ui/Skeleton';
import { TiltCard } from '../components/ui/TiltCard';
import { useToast } from '../context/ToastContext';
import type { PropertySettings, Room, Tenant } from '../types';
import { formatINR } from '../utils/format';

export function RoomsPage() {
  const { showToast } = useToast();

  const [rooms, setRooms] = useState<Room[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [settings, setSettings] = useState<PropertySettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [roomFormOpen, setRoomFormOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [occupancyRoomId, setOccupancyRoomId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Room | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [tenantModalOpen, setTenantModalOpen] = useState(false);
  const [preselectedRoomId, setPreselectedRoomId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [rRes, tRes, sRes] = await Promise.all([
        roomsApi.list(),
        tenantsApi.list(),
        settingsApi.get(),
      ]);
      setRooms(rRes);
      setTenants(tRes);
      setSettings(sRes);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load rooms'), { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await roomsApi.remove(deleteTarget.id);
      showToast(`Room ${deleteTarget.room_number} deleted`);
      setDeleteTarget(null);
      void loadData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Cannot delete room'), { variant: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return <PageSkeleton />;
  }

  const totalBeds = rooms
    .filter((r) => r.manual_status !== 'maintenance')
    .reduce((acc, r) => acc + r.capacity, 0);
  const occupiedBeds = rooms.reduce((acc, r) => acc + r.occupied_beds, 0);
  const availableBeds = rooms.reduce((acc, r) => acc + r.available_beds, 0);
  const occupancyPct = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

  const filteredRooms = rooms.filter((r) => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'available') return r.available_beds > 0;
    return r.room_status.toLowerCase() === statusFilter;
  });

  const occupancyRoom = rooms.find((r) => r.id === occupancyRoomId) || null;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Rooms"
        subtitle="Manage room inventory, bed capacity, occupancy, and monthly room tariffs."
        actions={
          <Button
            variant="primary"
            icon={<Plus className="h-3.5 w-3.5" />}
            onClick={() => {
              setEditingRoom(null);
              setRoomFormOpen(true);
            }}
          >
            Add Room
          </Button>
        }
      />

      {/* Compact Occupancy Summary Strip */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <TiltCard className="rounded-lg px-4 py-3">
          <div className="text-[12px] text-[#777F79]">Total Rooms</div>
          <div className="mt-1 text-[22px] font-semibold text-[#202522] tabular-nums">
            {rooms.length}
          </div>
        </TiltCard>
        <TiltCard className="rounded-lg px-4 py-3">
          <div className="text-[12px] text-[#777F79]">Occupied Beds</div>
          <div className="mt-1 text-[22px] font-semibold text-[#174C3C] tabular-nums">
            {occupiedBeds} <span className="text-[13px] font-normal text-[#777F79]">/ {totalBeds}</span>
          </div>
        </TiltCard>
        <TiltCard className="rounded-lg px-4 py-3">
          <div className="text-[12px] text-[#777F79]">Available Beds</div>
          <div className="mt-1 text-[22px] font-semibold text-[#202522] tabular-nums">
            {availableBeds}
          </div>
        </TiltCard>
        <TiltCard className="rounded-lg px-4 py-3">
          <div className="text-[12px] text-[#777F79]">Occupancy Rate</div>
          <div className="mt-1 text-[22px] font-semibold text-[#202522] tabular-nums">
            {occupancyPct}%
          </div>
        </TiltCard>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E7EAE6] bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: 'all', label: 'All Rooms' },
            { key: 'available', label: 'Beds Available' },
            { key: 'full', label: 'Full' },
            { key: 'vacant', label: 'Vacant' },
            { key: 'maintenance', label: 'Maintenance' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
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

        <div className="inline-flex rounded-md border border-[#E7EAE6] bg-[#F8F9F6] p-0.5">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[12px] font-medium transition-colors ${
              viewMode === 'table'
                ? 'bg-white text-[#202522] shadow-sm'
                : 'text-[#777F79] hover:text-[#202522]'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            Table
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[12px] font-medium transition-colors ${
              viewMode === 'grid'
                ? 'bg-white text-[#202522] shadow-sm'
                : 'text-[#777F79] hover:text-[#202522]'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Grid
          </button>
        </div>
      </div>

      {filteredRooms.length === 0 ? (
        <EmptyState
          icon={<BedDouble className="h-5 w-5" />}
          title="No rooms match this filter"
          description="Add a new room or switch filters to see your property's rooms."
          action={
            <Button
              variant="primary"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => {
                setEditingRoom(null);
                setRoomFormOpen(true);
              }}
            >
              Add Room
            </Button>
          }
        />
      ) : viewMode === 'table' ? (
        <div className="rounded-lg border border-[#E7EAE6] bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E7EAE6] bg-[#F8F9F6] text-[11px] font-semibold uppercase tracking-wider text-[#777F79]">
                  <th className="py-2.5 pl-5 pr-3">Room Number</th>
                  <th className="px-3 py-2.5">Capacity</th>
                  <th className="px-3 py-2.5">Occupied Beds</th>
                  <th className="px-3 py-2.5">Available Beds</th>
                  <th className="px-3 py-2.5">Monthly Room Rent</th>
                  <th className="px-3 py-2.5">Room Status</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EAE6] text-[13px]">
                {filteredRooms.map((room) => (
                  <tr key={room.id} className="hover:bg-[#FAFBF9] transition-colors">
                    <td className="py-3 pl-5 pr-3">
                      <div className="font-semibold text-[#202522]">Room {room.room_number}</div>
                      <div className="text-[11.5px] text-[#777F79]">
                        {room.floor} · {room.room_type}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-[#202522] tabular-nums">
                      {room.capacity} {room.capacity === 1 ? 'bed' : 'beds'}
                    </td>
                    <td className="px-3 py-3 tabular-nums">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-[#202522]">{room.occupied_beds}</span>
                        <div className="flex items-center gap-1">
                          {Array.from({ length: room.capacity }).map((_, idx) => (
                            <span
                              key={idx}
                              className={`h-3 w-4 rounded-[3px] ${
                                idx < room.occupied_beds ? 'bed-3d-occupied' : 'bed-3d-available'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 tabular-nums">
                      <span
                        className={
                          room.available_beds > 0
                            ? 'font-medium text-[#174C3C]'
                            : 'text-[#777F79]'
                        }
                      >
                        {room.available_beds}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-medium text-[#202522] tabular-nums">
                      {formatINR(room.monthly_rent)}
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={statusToTone(room.room_status)} dot>
                        {room.room_status}
                      </Badge>
                    </td>
                    <td className="py-3 pl-3 pr-5">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={<Users className="h-3.5 w-3.5" />}
                          onClick={() => setOccupancyRoomId(room.id)}
                        >
                          Occupancy
                        </Button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRoom(room);
                            setRoomFormOpen(true);
                          }}
                          className="rounded-md p-1.5 text-[#525A54] hover:bg-[#F0F3EE] hover:text-[#202522]"
                          title="Edit room"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(room)}
                          className="rounded-md p-1.5 text-[#777F79] hover:bg-[#FBEFEF] hover:text-[#A23333]"
                          title="Delete room"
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
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredRooms.map((room) => (
            <TiltCard
              key={room.id}
              className="rounded-lg p-4"
            >
              <div className="flex h-full flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[16px] font-semibold text-[#202522]">
                      Room {room.room_number}
                    </div>
                    <div className="text-[12px] text-[#777F79]">
                      {room.floor} · {room.room_type}
                    </div>
                  </div>
                  <Badge tone={statusToTone(room.room_status)} dot>
                    {room.room_status}
                  </Badge>
                </div>

                {/* 3D Bed Visual Slots */}
                <div className="mt-3 flex items-center gap-1.5">
                  {Array.from({ length: room.capacity }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`h-3.5 w-6 rounded-[4px] ${
                        idx < room.occupied_beds ? 'bed-3d-occupied' : 'bed-3d-available'
                      }`}
                      title={idx < room.occupied_beds ? 'Occupied bed' : 'Available bed'}
                    />
                  ))}
                  <span className="ml-1.5 text-[11px] text-[#777F79] tabular-nums">
                    {room.available_beds} open
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between border-y border-[#E7EAE6] py-2.5 text-[12.5px]">
                  <div>
                    <span className="text-[#777F79]">Occupancy: </span>
                    <strong className="text-[#202522] tabular-nums">
                      {room.occupied_beds}/{room.capacity} beds
                    </strong>
                  </div>
                  <div className="font-semibold text-[#202522] tabular-nums">
                    {formatINR(room.monthly_rent)}
                    <span className="text-[11px] font-normal text-[#777F79]">/mo</span>
                  </div>
                </div>

                <div className="mt-3 space-y-1">
                  {room.tenants.length === 0 ? (
                    <p className="text-[12px] text-[#777F79]">No residents assigned</p>
                  ) : (
                    room.tenants.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between text-[12.5px] text-[#3D4540]"
                      >
                        <span className="truncate">{t.full_name}</span>
                        <span className="text-[11.5px] text-[#777F79] tabular-nums">
                          {formatINR(t.monthly_rent)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E7EAE6] pt-3">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Users className="h-3.5 w-3.5" />}
                  onClick={() => setOccupancyRoomId(room.id)}
                >
                  Update Occupancy
                </Button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingRoom(room);
                      setRoomFormOpen(true);
                    }}
                    className="rounded-md p-1.5 text-[#525A54] hover:bg-[#F0F3EE]"
                    title="Edit room"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(room)}
                    className="rounded-md p-1.5 text-[#777F79] hover:bg-[#FBEFEF] hover:text-[#A23333]"
                    title="Delete room"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              </div>
            </TiltCard>
          ))}
        </div>
      )}

      <RoomFormModal
        open={roomFormOpen}
        onClose={() => {
          setRoomFormOpen(false);
          setEditingRoom(null);
        }}
        onSaved={() => void loadData()}
        editingRoom={editingRoom}
        defaultRent={settings?.default_monthly_rent ?? 8500}
      />

      <RoomOccupancyModal
        room={occupancyRoom}
        allTenants={tenants}
        onClose={() => setOccupancyRoomId(null)}
        onUpdated={() => void loadData()}
        onAddNewTenantToRoom={(rId) => {
          setPreselectedRoomId(rId);
          setTenantModalOpen(true);
        }}
      />

      <TenantFormModal
        open={tenantModalOpen}
        onClose={() => {
          setTenantModalOpen(false);
          setPreselectedRoomId(null);
        }}
        onSaved={() => void loadData()}
        rooms={rooms}
        settings={settings}
        preselectedRoomId={preselectedRoomId}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        title={`Delete Room ${deleteTarget?.room_number ?? ''}`}
        description={`Are you sure you want to delete Room ${deleteTarget?.room_number ?? ''}? Only rooms with 0 active residents can be deleted.`}
        confirmLabel="Delete Room"
        loading={deleting}
      />
    </div>
  );
}
