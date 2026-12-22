import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ShieldCheck, User } from 'lucide-react';
import { extractErrorMessage } from '../api/client';
import { BrandMark } from '../components/layout/Sidebar';
import { Backdrop3D } from '../components/ui/Backdrop3D';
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
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const x = e.clientX / window.innerWidth - 0.5;
    const y = e.clientY / window.innerHeight - 0.5;
    setOffset({ x, y });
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
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setOffset({ x: 0, y: 0 })}
      className="relative flex min-h-screen flex-col items-center justify-center px-4 py-10 overflow-hidden"
    >
      <Backdrop3D offset={offset} />

      <div className="relative z-10 w-full max-w-[430px] perspective-scene">
        {/* Clean Brand Header */}
        <div className="mb-5 flex flex-col items-center text-center">
          <div className="flex items-center gap-2.5 rounded-xl border border-white/80 bg-white/85 px-3.5 py-2 shadow-[0_8px_20px_-6px_rgba(23,76,60,0.22),inset_0_1px_0_#fff] backdrop-blur-sm">
            <BrandMark />
            <div className="text-left">
              <div className="text-[15.5px] font-semibold tracking-[-0.02em] text-[#202522] leading-none">
                PG PayTrack
              </div>
              <div className="mt-1 text-[11px] text-[#5B635D] leading-none">
                Property &amp; Rent Ledger
              </div>
            </div>
          </div>
        </div>

        {/* Centered 3D Elevated Auth Card */}
        <div
          className="surface-3d rounded-2xl p-6 sm:p-7"
          style={{
            transform: `rotateX(${(-offset.y * 3).toFixed(2)}deg) rotateY(${(offset.x * 3.5).toFixed(2)}deg)`,
            transition: 'transform 220ms ease-out',
            boxShadow:
              'inset 0 1px 0 rgba(255,255,255,1), 0 24px 48px -14px rgba(17,58,46,0.22), 0 6px 14px -4px rgba(32,37,34,0.08)',
          }}
        >
          {/* Clear Separate Admin & Tenant Switcher */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#DCE3DA] bg-[#EBF0EA] p-1">
            <button
              type="button"
              onClick={() => switchMode('admin')}
              className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-[13px] font-semibold transition-all ${
                portalMode === 'admin'
                  ? 'bg-white text-[#174C3C] shadow-[0_2px_6px_rgba(23,76,60,0.14),0_1px_0_#DFE6DD,inset_0_1px_0_#fff]'
                  : 'text-[#525A54] hover:text-[#202522]'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              <span>PG Admin</span>
            </button>
            <button
              type="button"
              onClick={() => switchMode('tenant')}
              className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-[13px] font-semibold transition-all ${
                portalMode === 'tenant'
                  ? 'bg-white text-[#174C3C] shadow-[0_2px_6px_rgba(23,76,60,0.14),0_1px_0_#DFE6DD,inset_0_1px_0_#fff]'
                  : 'text-[#525A54] hover:text-[#202522]'
              }`}
            >
              <User className="h-4 w-4" />
              <span>Tenant</span>
            </button>
          </div>

          <div className="mt-5">
            <h1 className="text-[20px] font-semibold tracking-[-0.015em] text-[#202522]">
              {portalMode === 'admin' ? 'Admin Sign In' : 'Tenant Sign In'}
            </h1>
            <p className="mt-1 text-[13px] text-[#5B635D]">
              {portalMode === 'admin'
                ? 'Full access to all tenants, rooms, payments, and reports.'
                : 'Check your room rent, payment history, and submit UPI UTR.'}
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
                    : 'pranav.k@gmail.com or 9611556677'
                }
                className="mt-1 h-10 w-full rounded-lg border border-[#D4DCD2] bg-white px-3 text-[13px] text-[#202522] shadow-[inset_0_1px_2px_rgba(32,37,34,0.03)] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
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
                  className="h-10 w-full rounded-lg border border-[#D4DCD2] bg-white pl-3 pr-9 text-[13px] text-[#202522] shadow-[inset_0_1px_2px_rgba(32,37,34,0.03)] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  className="absolute right-2.5 top-3 text-[#777F79] hover:text-[#202522]"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" className="w-full h-10" loading={loading}>
              {portalMode === 'admin' ? 'Sign In as PG Admin' : 'Sign In as Tenant'}
            </Button>
          </form>

          {/* Compact Demo Credentials Bar */}
          <div className="mt-5 rounded-xl border border-[#DCE3DA] bg-[#F1F5F0] p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-[#202522]">
                  {portalMode === 'admin' ? 'Demo PG Admin' : 'Demo Tenant (Room 103)'}
                </p>
                <p className="mt-0.5 truncate text-[11.5px] text-[#5B635D]">
                  {portalMode === 'admin'
                    ? 'rajesh@srisairesidency.in · PayTrack@2026'
                    : 'pranav.k@gmail.com · Tenant@2026'}
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={fillDemo}>
                Fill
              </Button>
            </div>
          </div>

          {portalMode === 'admin' ? (
            <p className="mt-4 text-center text-[12.5px] text-[#5B635D]">
              New PG property?{' '}
              <Link to="/register" className="font-semibold text-[#174C3C] hover:underline">
                Create admin account
              </Link>
            </p>
          ) : (
            <p className="mt-4 text-center text-[12px] text-[#5B635D]">
              Credentials are provided by your PG Admin (default:{' '}
              <span className="font-mono text-[#202522]">Tenant@2026</span>).
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
