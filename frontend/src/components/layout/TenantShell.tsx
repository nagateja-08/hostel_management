import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import {
  Calendar,
  CreditCard,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { BrandMark } from './Sidebar';

const TENANT_NAV = [
  { to: '/tenant', label: 'My Overview', icon: LayoutDashboard },
  { to: '/tenant/pay', label: 'Pay Rent / Submit UTR', icon: QrCode },
  { to: '/tenant/payments', label: 'Payment History', icon: CreditCard },
  { to: '/tenant/profile', label: 'My Room & Account', icon: UserCheck },
];

export function TenantShell() {
  const { tenantUser, logout } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const initials = (tenantUser?.full_name || 'R')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const currentNav = TENANT_NAV.find((n) => n.to === location.pathname) || TENANT_NAV[0];

  const sidebarContent = (
    <div className="flex h-full w-[240px] flex-col border-r border-[#E7EAE6] bg-white shadow-[2px_0_12px_-6px_rgba(32,37,34,0.06)]">
      <div className="flex h-14 items-center justify-between border-b border-[#E7EAE6] px-4">
        <Link
          to="/tenant"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 min-w-0"
        >
          <BrandMark />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[14.5px] font-semibold tracking-[-0.015em] text-[#202522] leading-none">
                PG PayTrack
              </span>
              <span className="rounded border border-[#E2E6E0] bg-[#F8F9F6] px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-[#525A54]">
                Tenant
              </span>
            </div>
            <div className="mt-1 truncate text-[11px] text-[#777F79] leading-none">
              {tenantUser?.property_name || 'Resident Portal'}
            </div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded p-1 text-[#777F79] hover:bg-[#F4F6F3] lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5" aria-label="Resident navigation">
        <div className="px-2.5 pb-1 text-[10.5px] font-semibold tracking-[0.06em] text-[#777F79]">
          RESIDENT PORTAL
        </div>
        {TENANT_NAV.map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors ${
                active
                  ? 'bg-[#EAF3ED] font-medium text-[#174C3C] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]'
                  : 'font-normal text-[#4B534D] hover:bg-[#F5F7F4] hover:text-[#202522]'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#174C3C]' : 'text-[#777F79]'}`} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-[#E7EAE6] p-3">
        <div className="flex items-center gap-2.5 rounded-md px-2 py-1.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#CFE2D5] bg-[#EAF3ED] text-[12px] font-semibold text-[#174C3C]">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-[#202522] leading-tight">
              {tenantUser?.full_name}
            </p>
            <p className="truncate text-[11.5px] text-[#777F79] leading-tight">
              Room {tenantUser?.room_number || '-'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            logout();
          }}
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md border border-[#E7EAE6] bg-white px-2 py-1.5 text-[12px] font-medium text-[#525A54] hover:bg-[#FBEFEF] hover:border-[#F1CECE] hover:text-[#A23333] transition-colors"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F9F6] text-[#202522]">
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-[240px]">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#202522]/35"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full">{sidebarContent}</div>
        </div>
      )}

      <div className="lg:pl-[240px] flex min-h-screen flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-[#E7EAE6] bg-white px-4 lg:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-1.5 text-[#525A54] hover:bg-[#F4F6F3] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="font-semibold text-[13.5px] text-[#202522] truncate">
              {currentNav.label}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden sm:flex items-center gap-1.5 rounded-md border border-[#CFE2D5] bg-[#EAF3ED] px-2.5 py-1 text-[12px] font-medium text-[#174C3C]">
              <Home className="h-3.5 w-3.5" />
              <span>Room {tenantUser?.room_number || '-'}</span>
            </div>
            <div className="hidden md:flex items-center gap-1.5 rounded-md border border-[#E7EAE6] bg-[#F8F9F6] px-2.5 py-1 text-[12px] text-[#525A54] tabular-nums">
              <Calendar className="h-3.5 w-3.5 text-[#777F79]" />
              <span>{todayFormatted}</span>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-5 sm:px-6 lg:px-7">
          <div className="mx-auto max-w-[1180px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
