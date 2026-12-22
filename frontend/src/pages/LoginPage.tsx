import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BedDouble,
  CheckCircle2,
  Eye,
  EyeOff,
  ShieldCheck,
  User,
} from 'lucide-react';
import { extractErrorMessage } from '../api/client';
import { BrandMark } from '../components/layout/Sidebar';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

type LoginPortalMode = 'admin' | 'tenant';

export function LoginPage() {
  const { login, loginTenant } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [portalMode, setPortalMode] = useState<LoginPortalMode>('admin');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Subtle 3D parallax state for the left showcase stage
  const [tilt, setTilt] = useState({ rx: 3, ry: -5 });

  const handleStageMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((3 - py * 6).toFixed(2)),
      ry: Number((-5 + px * 8).toFixed(2)),
    });
  };

  const switchMode = (next: LoginPortalMode) => {
    setPortalMode(next);
    setIdentifier('');
    setPassword('');
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (portalMode === 'admin') {
        await login(identifier.trim(), password);
        showToast('Signed in as PG Admin');
        navigate('/', { replace: true });
      } else {
        await loginTenant(identifier.trim(), password);
        showToast('Signed in to Resident Portal');
        navigate('/tenant', { replace: true });
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid login credentials'));
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = () => {
    setError('');
    if (portalMode === 'admin') {
      setIdentifier('rajesh@srisairesidency.in');
      setPassword('PayTrack@2026');
    } else {
      setIdentifier('pranav.k@gmail.com');
      setPassword('Tenant@2026');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-8 sm:px-6 lg:px-10">
      <div className="mx-auto grid w-full max-w-[1040px] grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Left: 3D Layered Architectural Showcase */}
        <div className="lg:col-span-6 space-y-6">
          <div className="flex items-center gap-3">
            <div className="rounded-lg shadow-[0_6px_14px_-4px_rgba(23,76,60,0.35)]">
              <BrandMark />
            </div>
            <div>
              <div className="text-[18px] font-semibold tracking-[-0.02em] text-[#202522] leading-none">
                PG PayTrack
              </div>
              <div className="mt-1 text-[12.5px] text-[#777F79] leading-none">
                Property, room & rent ledger platform
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h1 className="text-[26px] sm:text-[30px] font-semibold tracking-[-0.025em] text-[#202522] leading-tight">
              Two dedicated workspaces for{' '}
              <span className="text-[#174C3C]">PG Admins</span> and{' '}
              <span className="text-[#174C3C]">Residents</span>.
            </h1>
            <p className="text-[13.5px] text-[#5B635D] leading-relaxed max-w-lg">
              Owners control complete room inventory, resident ledgers, UPI credit verification,
              and financial reports. Tenants track their own rent schedule and submit payment
              references directly.
            </p>
          </div>

          {/* 3D Layered Perspective Card Stack */}
          <div
            onMouseMove={handleStageMove}
            onMouseLeave={() => setTilt({ rx: 3, ry: -5 })}
            className="hidden sm:block perspective-scene py-2"
          >
            <div
              style={{
                transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                transition: 'transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)',
              }}
              className="preserve-3d relative mx-auto max-w-[440px]"
            >
              {/* Back Layer: Admin Overview Card */}
              <div
                className="surface-3d rounded-xl p-4"
                style={{ transform: 'translateZ(0px)' }}
              >
                <div className="flex items-center justify-between border-b border-[#E7EAE6] pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[#174C3C]" />
                    <span className="text-[12px] font-semibold text-[#202522]">
                      Admin Control · Sri Sai Residency PG
                    </span>
                  </div>
                  <span className="rounded bg-[#EAF3ED] px-2 py-0.5 text-[10.5px] font-semibold text-[#174C3C]">
                    All Property Data
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2.5">
                  <div className="rounded-lg border border-[#E7EAE6] bg-[#F8F9F6] p-2.5">
                    <div className="text-[10.5px] text-[#777F79]">Expected</div>
                    <div className="mt-0.5 text-[15px] font-semibold text-[#202522] tabular-nums">
                      ₹1,29,000
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#CFE2D5] bg-[#EAF3ED]/70 p-2.5">
                    <div className="text-[10.5px] text-[#174C3C]">Collected</div>
                    <div className="mt-0.5 text-[15px] font-semibold text-[#174C3C] tabular-nums">
                      ₹86,500
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#E7EAE6] bg-[#F8F9F6] p-2.5">
                    <div className="text-[10.5px] text-[#777F79]">Occupancy</div>
                    <div className="mt-0.5 text-[15px] font-semibold text-[#202522] tabular-nums">
                      15 / 18 beds
                    </div>
                  </div>
                </div>
                {/* 3D bed blocks preview */}
                <div className="mt-3 flex items-center justify-between rounded-lg border border-[#E7EAE6] bg-white px-3 py-2">
                  <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#525A54]">
                    <BedDouble className="h-3.5 w-3.5 text-[#174C3C]" />
                    Room Bed Matrix
                  </span>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <span
                        key={i}
                        className={`h-3.5 w-5 rounded-[4px] ${
                          i <= 4 ? 'bed-3d-occupied' : 'bed-3d-available'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Front Elevated Layer: Resident Payment Card */}
              <div
                className="surface-3d mt-3 ml-6 rounded-xl p-3.5"
                style={{
                  transform: 'translateZ(26px)',
                  boxShadow:
                    'inset 0 1px 0 rgba(255,255,255,0.95), 0 16px 32px -12px rgba(23,76,60,0.22), 0 4px 10px -2px rgba(32,37,34,0.08)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#EAF3ED] text-[#174C3C]">
                      <User className="h-3.5 w-3.5" />
                    </div>
                    <div>
                      <div className="text-[12.5px] font-semibold text-[#202522]">
                        Tenant Portal · Room 103
                      </div>
                      <div className="text-[11px] text-[#777F79]">
                        Submit UPI UTR & track personal rent
                      </div>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-md border border-[#CFE2D5] bg-[#EAF3ED] px-2 py-0.5 text-[11px] font-medium text-[#174C3C]">
                    <CheckCircle2 className="h-3 w-3" />
                    Owner Verified
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Explicit role separation cards */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => switchMode('admin')}
              className={`rounded-lg border p-3 text-left transition-all ${
                portalMode === 'admin'
                  ? 'border-[#174C3C] bg-[#EAF3ED]/60 shadow-[0_4px_12px_-4px_rgba(23,76,60,0.18)]'
                  : 'border-[#E7EAE6] bg-white hover:border-[#CFD8CF]'
              }`}
            >
              <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#202522]">
                <ShieldCheck className="h-4 w-4 text-[#174C3C]" />
                <span>PG Admin Portal</span>
              </div>
              <p className="mt-1 text-[11.5px] text-[#5B635D]">
                Full access to all tenants, rooms, payments, reminders & reports.
              </p>
            </button>

            <button
              type="button"
              onClick={() => switchMode('tenant')}
              className={`rounded-lg border p-3 text-left transition-all ${
                portalMode === 'tenant'
                  ? 'border-[#174C3C] bg-[#EAF3ED]/60 shadow-[0_4px_12px_-4px_rgba(23,76,60,0.18)]'
                  : 'border-[#E7EAE6] bg-white hover:border-[#CFD8CF]'
              }`}
            >
              <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#202522]">
                <User className="h-4 w-4 text-[#174C3C]" />
                <span>Tenant Portal</span>
              </div>
              <p className="mt-1 text-[11.5px] text-[#5B635D]">
                View your room, balance, receipts & submit UPI transaction refs.
              </p>
            </button>
          </div>
        </div>

        {/* Right: 3D Tactile Login Card */}
        <div className="lg:col-span-6">
          <div className="surface-3d mx-auto w-full max-w-[430px] rounded-xl p-6">
            {/* Tactile 3D Role Switcher */}
            <div className="rounded-lg border border-[#E2E6E0] bg-[#F3F5F1] p-1 grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => switchMode('admin')}
                className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-[12.5px] font-semibold transition-all ${
                  portalMode === 'admin'
                    ? 'bg-white text-[#174C3C] shadow-[0_1px_3px_rgba(32,37,34,0.12),inset_0_1px_0_#fff]'
                    : 'text-[#5B635D] hover:text-[#202522]'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>PG Admin</span>
              </button>
              <button
                type="button"
                onClick={() => switchMode('tenant')}
                className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-[12.5px] font-semibold transition-all ${
                  portalMode === 'tenant'
                    ? 'bg-white text-[#174C3C] shadow-[0_1px_3px_rgba(32,37,34,0.12),inset_0_1px_0_#fff]'
                    : 'text-[#5B635D] hover:text-[#202522]'
                }`}
              >
                <User className="h-3.5 w-3.5" />
                <span>Tenant</span>
              </button>
            </div>

            <div className="mt-5">
              <h2 className="text-[20px] font-semibold tracking-[-0.015em] text-[#202522]">
                {portalMode === 'admin' ? 'Admin Sign In' : 'Resident Sign In'}
              </h2>
              <p className="mt-1 text-[13px] text-[#777F79]">
                {portalMode === 'admin'
                  ? 'Access complete property data, residents, rooms, and financial ledgers.'
                  : 'View your monthly rent status, room details, and submit UPI references.'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {error && (
                <div className="rounded-md border border-[#F1CECE] bg-[#FBEFEF] px-3 py-2 text-[12.5px] text-[#A23333]">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-[12.5px] font-medium text-[#202522]">
                  {portalMode === 'admin' ? 'Admin Email Address' : 'Registered Email or Mobile'}
                </label>
                <input
                  type={portalMode === 'admin' ? 'email' : 'text'}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={
                    portalMode === 'admin'
                      ? 'owner@property.in'
                      : 'e.g. pranav.k@gmail.com or 9611556677'
                  }
                  className="mt-1 h-9 w-full rounded-md border border-[#DCE0DA] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
                  required
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[#202522]">Password</label>
                <div className="relative mt-1">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="h-9 w-full rounded-md border border-[#DCE0DA] bg-white pl-3 pr-9 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-2.5 top-2.5 text-[#777F79] hover:text-[#202522]"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button type="submit" className="w-full" loading={loading}>
                {portalMode === 'admin' ? 'Sign In as PG Admin' : 'Sign In as Tenant'}
              </Button>
            </form>

            {/* Dedicated Demo Box per Role */}
            <div className="mt-5 rounded-lg border border-[#E2E6E0] bg-[#F8F9F6] p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[12px] font-medium text-[#202522]">
                    {portalMode === 'admin'
                      ? 'Demo Admin (Sri Sai Residency PG)'
                      : 'Demo Resident (Pranav Kulkarni · Rm 103)'}
                  </p>
                  <p className="mt-0.5 truncate text-[11.5px] text-[#777F79]">
                    {portalMode === 'admin'
                      ? 'rajesh@srisairesidency.in · PayTrack@2026'
                      : 'pranav.k@gmail.com (or 9611556677) · Tenant@2026'}
                  </p>
                </div>
                <Button variant="secondary" size="sm" onClick={fillDemo}>
                  Fill
                </Button>
              </div>
            </div>

            {portalMode === 'admin' ? (
              <p className="mt-4 text-center text-[12.5px] text-[#777F79]">
                New PG property?{' '}
                <Link to="/register" className="font-medium text-[#174C3C] hover:underline">
                  Create admin account
                </Link>
              </p>
            ) : (
              <p className="mt-4 text-center text-[12px] text-[#777F79]">
                Resident portal login is provisioned by your PG Admin (default initial password:{' '}
                <span className="font-mono text-[#202522]">Tenant@2026</span>).
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
