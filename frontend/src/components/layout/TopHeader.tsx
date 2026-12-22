import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  Calendar,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  Search,
  Settings,
  Users,
  BedDouble,
} from 'lucide-react';
import { dashboardApi, roomsApi, tenantsApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import type { NotificationAlert, Room, Tenant } from '../../types';

function resolveRouteTitle(pathname: string): { title: string; parent?: { label: string; to: string } } {
  if (pathname === '/') return { title: 'Dashboard' };
  if (pathname === '/tenants') return { title: 'Tenants' };
  if (pathname.startsWith('/tenants/')) {
    return { title: 'Resident Ledger', parent: { label: 'Tenants', to: '/tenants' } };
  }
  if (pathname === '/rooms') return { title: 'Rooms' };
  if (pathname === '/payments') return { title: 'Payments' };
  if (pathname === '/pending-rent') return { title: 'Outstanding Payments' };
  if (pathname === '/reports') return { title: 'Reports' };
  if (pathname === '/settings') return { title: 'Settings' };
  return { title: 'PG PayTrack' };
}

export function TopHeader({ onOpenMobileMenu }: { onOpenMobileMenu: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { owner, logout } = useAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [alerts, setAlerts] = useState<NotificationAlert[]>([]);

  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const routeInfo = resolveRouteTitle(location.pathname);

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  useEffect(() => {
    dashboardApi
      .getNotifications()
      .then((res) => setAlerts(res.items))
      .catch(() => {});
  }, [location.pathname]);

  useEffect(() => {
    if (!searchOpen) return;
    Promise.all([tenantsApi.list(), roomsApi.list()])
      .then(([t, r]) => {
        setTenants(t);
        setRooms(r);
      })
      .catch(() => {});
  }, [searchOpen]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    const handleShortcut = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleShortcut);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleShortcut);
    };
  }, []);

  const q = searchQuery.trim().toLowerCase();
  const matchedTenants = q
    ? tenants
        .filter(
          (t) =>
            t.full_name.toLowerCase().includes(q) ||
            t.phone.includes(q) ||
            t.room_number.toLowerCase().includes(q)
        )
        .slice(0, 5)
    : [];
  const matchedRooms = q
    ? rooms.filter((r) => r.room_number.toLowerCase().includes(q)).slice(0, 3)
    : [];

  const initials = (owner?.full_name || 'PG')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-[#E7EAE6] bg-white px-4 lg:px-6">
      {/* Left: mobile menu + breadcrumb / page title */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-md p-1.5 text-[#525A54] hover:bg-[#F4F6F3] lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-1.5 min-w-0 text-[13.5px]">
          {routeInfo.parent ? (
            <>
              <Link
                to={routeInfo.parent.to}
                className="text-[#777F79] hover:text-[#174C3C] transition-colors truncate"
              >
                {routeInfo.parent.label}
              </Link>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#9CA39E]" />
              <span className="font-semibold text-[#202522] truncate">{routeInfo.title}</span>
            </>
          ) : (
            <span className="font-semibold text-[#202522] truncate">{routeInfo.title}</span>
          )}
        </div>
      </div>

      {/* Right: global search + date + notification + profile */}
      <div className="flex items-center gap-2.5">
        <div ref={searchRef} className="relative hidden md:block">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#777F79]" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search tenant, phone, or room..."
              className="h-8 w-60 lg:w-72 rounded-md border border-[#E7EAE6] bg-[#F8F9F6] pl-8 pr-7 text-[12.5px] text-[#202522] placeholder:text-[#777F79] focus:border-[#174C3C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#174C3C]/10"
            />
            <span className="pointer-events-none absolute right-2 rounded border border-[#E0E4DE] bg-white px-1 text-[10px] text-[#777F79]">
              /
            </span>
          </div>

          {searchOpen && q.length > 0 && (
            <div className="absolute right-0 mt-1.5 w-80 rounded-lg border border-[#E7EAE6] bg-white shadow-lg overflow-hidden z-40">
              {matchedTenants.length === 0 && matchedRooms.length === 0 ? (
                <div className="px-3.5 py-4 text-center text-[12.5px] text-[#777F79]">
                  No residents or rooms match "{searchQuery}"
                </div>
              ) : (
                <div className="divide-y divide-[#E7EAE6]">
                  {matchedTenants.length > 0 && (
                    <div className="p-1.5">
                      <div className="px-2 py-1 text-[10.5px] font-semibold tracking-wider text-[#777F79]">
                        RESIDENTS
                      </div>
                      {matchedTenants.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            setSearchQuery('');
                            navigate(`/tenants/${t.id}`);
                          }}
                          className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left hover:bg-[#F4F6F3]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Users className="h-3.5 w-3.5 shrink-0 text-[#777F79]" />
                            <span className="truncate text-[13px] font-medium text-[#202522]">
                              {t.full_name}
                            </span>
                          </div>
                          <span className="text-[11.5px] text-[#777F79] tabular-nums">
                            Room {t.room_number}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  {matchedRooms.length > 0 && (
                    <div className="p-1.5">
                      <div className="px-2 py-1 text-[10.5px] font-semibold tracking-wider text-[#777F79]">
                        ROOMS
                      </div>
                      {matchedRooms.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            setSearchQuery('');
                            navigate('/rooms');
                          }}
                          className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left hover:bg-[#F4F6F3]"
                        >
                          <div className="flex items-center gap-2">
                            <BedDouble className="h-3.5 w-3.5 text-[#777F79]" />
                            <span className="text-[13px] font-medium text-[#202522]">
                              Room {r.room_number}
                            </span>
                          </div>
                          <span className="text-[11.5px] text-[#777F79] tabular-nums">
                            {r.occupied_beds}/{r.capacity} beds
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Current date pill */}
        <div className="hidden xl:flex items-center gap-1.5 rounded-md border border-[#E7EAE6] bg-[#F8F9F6] px-2.5 py-1 text-[12px] text-[#525A54] tabular-nums">
          <Calendar className="h-3.5 w-3.5 text-[#777F79]" />
          <span>{todayFormatted}</span>
        </div>

        {/* Notification Bell */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            className="relative flex h-8 w-8 items-center justify-center rounded-md border border-[#E7EAE6] bg-white text-[#525A54] hover:bg-[#F4F6F3] transition-colors"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {alerts.length > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#C94C4C] px-1 text-[10px] font-semibold text-white tabular-nums">
                {alerts.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-1.5 w-80 rounded-lg border border-[#E7EAE6] bg-white shadow-lg overflow-hidden z-40">
              <div className="flex items-center justify-between border-b border-[#E7EAE6] px-3.5 py-2.5">
                <span className="text-[12.5px] font-semibold text-[#202522]">
                  Actionable Alerts
                </span>
                <span className="text-[11px] text-[#777F79] tabular-nums">
                  {alerts.length} active
                </span>
              </div>
              {alerts.length === 0 ? (
                <div className="px-4 py-6 text-center text-[12.5px] text-[#777F79]">
                  All rent balances and UPI receipts are up to date.
                </div>
              ) : (
                <div className="max-h-72 divide-y divide-[#E7EAE6] overflow-y-auto">
                  {alerts.map((al) => (
                    <button
                      key={al.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate(al.route);
                      }}
                      className="flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left hover:bg-[#F8F9F6] transition-colors"
                    >
                      <AlertCircle
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          al.type === 'overdue' ? 'text-[#C94C4C]' : 'text-[#D99A32]'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-[12.5px] font-medium text-[#202522]">
                          {al.title}
                        </p>
                        <p className="mt-0.5 text-[11.5px] text-[#777F79]">{al.detail}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Owner profile menu */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => setProfileOpen((prev) => !prev)}
            className="flex h-8 items-center gap-2 rounded-md border border-[#E7EAE6] bg-white px-2 text-[12.5px] font-medium text-[#202522] hover:bg-[#F4F6F3] transition-colors"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded bg-[#EAF3ED] text-[10.5px] font-semibold text-[#174C3C]">
              {initials}
            </span>
            <span className="hidden sm:inline max-w-[120px] truncate">
              {owner?.full_name.split(' ')[0] || 'Owner'}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-[#777F79]" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-1.5 w-52 rounded-lg border border-[#E7EAE6] bg-white py-1 shadow-lg z-40">
              <div className="border-b border-[#E7EAE6] px-3 py-2">
                <p className="truncate text-[12.5px] font-semibold text-[#202522]">
                  {owner?.full_name}
                </p>
                <p className="truncate text-[11.5px] text-[#777F79]">{owner?.property_name}</p>
              </div>
              <Link
                to="/settings"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2 px-3 py-2 text-[12.5px] text-[#3D4540] hover:bg-[#F4F6F3]"
              >
                <Settings className="h-3.5 w-3.5 text-[#777F79]" />
                <span>Property & Account Settings</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  logout();
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12.5px] text-[#A23333] hover:bg-[#FBEFEF]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Log out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
