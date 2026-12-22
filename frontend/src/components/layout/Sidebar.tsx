import { Link, useLocation } from 'react-router-dom';
import {
  BarChart3,
  BedDouble,
  Clock3,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Settings,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface NavGroup {
  label: string;
  items: Array<{
    to: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'OVERVIEW',
    items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'PROPERTY MANAGEMENT',
    items: [
      { to: '/tenants', label: 'Tenants', icon: Users },
      { to: '/rooms', label: 'Rooms', icon: BedDouble },
    ],
  },
  {
    label: 'FINANCIALS',
    items: [
      { to: '/payments', label: 'Payments', icon: CreditCard },
      { to: '/pending-rent', label: 'Pending Rent', icon: Clock3 },
      { to: '/reports', label: 'Reports', icon: BarChart3 },
    ],
  },
  {
    label: 'OTHER',
    items: [{ to: '/settings', label: 'Settings', icon: Settings }],
  },
];

export function BrandMark() {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      <rect width="28" height="28" rx="6" fill="#174C3C" />
      <path
        d="M7.5 13.2L14 7.8L20.5 13.2V20.2C20.5 20.6418 20.1418 21 19.7 21H8.3C7.85817 21 7.5 20.6418 7.5 20.2V13.2Z"
        stroke="#FFFFFF"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M11.5 21V15.4C11.5 14.9582 11.8582 14.6 12.3 14.6H15.7C16.1418 14.6 16.5 14.9582 16.5 15.4V21"
        stroke="#EAF3ED"
        strokeWidth="1.5"
      />
    </svg>
  );
}

export function Sidebar({
  mobileOpen,
  onCloseMobile,
}: {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const location = useLocation();
  const { owner, logout } = useAuth();

  const initials = (owner?.full_name || 'PG')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const isActivePath = (to: string) => {
    if (to === '/') return location.pathname === '/';
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  };

  const sidebarContent = (
    <div className="flex h-full w-[240px] flex-col border-r border-[#E7EAE6] bg-white shadow-[2px_0_12px_-6px_rgba(32,37,34,0.06)]">
      {/* Brand header */}
      <div className="flex h-14 items-center justify-between border-b border-[#E7EAE6] px-4">
        <Link to="/" onClick={onCloseMobile} className="flex items-center gap-2.5 min-w-0">
          <BrandMark />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[14.5px] font-semibold tracking-[-0.015em] text-[#202522] leading-none">
                PG PayTrack
              </span>
              <span className="rounded border border-[#CFE2D5] bg-[#EAF3ED] px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-[#174C3C]">
                Admin
              </span>
            </div>
            <div className="mt-1 truncate text-[11px] text-[#777F79] leading-none">
              {owner?.property_name || 'Property Ledger'}
            </div>
          </div>
        </Link>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded p-1 text-[#777F79] hover:bg-[#F4F6F3] lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="px-2.5 pb-1.5 text-[10.5px] font-semibold tracking-[0.06em] text-[#777F79]">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActivePath(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={onCloseMobile}
                    className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors ${
                      active
                        ? 'bg-[#EAF3ED] font-medium text-[#174C3C]'
                        : 'font-normal text-[#4B534D] hover:bg-[#F5F7F4] hover:text-[#202522]'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-[#174C3C]' : 'text-[#777F79]'
                      }`}
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom owner profile & actions */}
      <div className="border-t border-[#E7EAE6] p-3">
        <div className="flex items-center gap-2.5 rounded-md px-2 py-1.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#CFE2D5] bg-[#EAF3ED] text-[12px] font-semibold text-[#174C3C]">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-[#202522] leading-tight">
              {owner?.full_name || 'Owner'}
            </p>
            <p className="truncate text-[11.5px] text-[#777F79] leading-tight">
              {owner?.email || ''}
            </p>
          </div>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1">
          <Link
            to="/settings"
            onClick={onCloseMobile}
            className="flex items-center justify-center gap-1.5 rounded-md border border-[#E7EAE6] bg-[#F8F9F6] px-2 py-1.5 text-[12px] font-medium text-[#3D4540] hover:bg-[#F0F2EE] transition-colors"
          >
            <UserCog className="h-3.5 w-3.5 text-[#777F79]" />
            <span>Account</span>
          </Link>
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              logout();
            }}
            className="flex items-center justify-center gap-1.5 rounded-md border border-[#E7EAE6] bg-white px-2 py-1.5 text-[12px] font-medium text-[#525A54] hover:bg-[#FBEFEF] hover:border-[#F1CECE] hover:text-[#A23333] transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-[240px]">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#202522]/35"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
