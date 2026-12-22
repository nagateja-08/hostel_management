import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { extractErrorMessage } from '../api/client';
import { BrandMark } from '../components/layout/Sidebar';
import { Backdrop3D } from '../components/ui/Backdrop3D';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function RegisterPage() {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [propertyName, setPropertyName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    setOffset({
      x: e.clientX / window.innerWidth - 0.5,
      y: e.clientY / window.innerHeight - 0.5,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setLoading(true);
    try {
      await register({
        full_name: fullName.trim(),
        property_name: propertyName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        password,
      });
      showToast('Account created', { description: 'Welcome to PG PayTrack.' });
      navigate('/', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to create account'));
    } finally {
      setLoading(false);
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
        <div className="mb-5 flex flex-col items-center text-center">
          <div className="flex items-center gap-2.5 rounded-xl border border-white/80 bg-white/85 px-3.5 py-2 shadow-[0_8px_20px_-6px_rgba(23,76,60,0.22),inset_0_1px_0_#fff] backdrop-blur-sm">
            <BrandMark />
            <div className="text-left">
              <div className="text-[15.5px] font-semibold tracking-[-0.02em] text-[#202522] leading-none">
                PG PayTrack
              </div>
              <div className="mt-1 text-[11px] text-[#5B635D] leading-none">
                Admin Workspace Setup
              </div>
            </div>
          </div>
        </div>

        <div
          className="surface-3d rounded-2xl p-6 sm:p-7"
          style={{
            transform: `rotateX(${(-offset.y * 3).toFixed(2)}deg) rotateY(${(offset.x * 3.5).toFixed(2)}deg)`,
            transition: 'transform 220ms ease-out',
            boxShadow:
              'inset 0 1px 0 rgba(255,255,255,1), 0 24px 48px -14px rgba(17,58,46,0.22), 0 6px 14px -4px rgba(32,37,34,0.08)',
          }}
        >
          <h1 className="text-[20px] font-semibold tracking-[-0.015em] text-[#202522]">
            Create PG Admin account
          </h1>
          <p className="mt-1 text-[13px] text-[#5B635D]">
            Set up your property workspace. Residents log in via the Tenant tab.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            {error && (
              <div className="rounded-md border border-[#F1CECE] bg-[#FBEFEF] px-3 py-2 text-[12.5px] text-[#A23333]">
                {error}
              </div>
            )}

            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">Owner Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Rajesh Kulkarni"
                className="mt-1 h-9 w-full rounded-lg border border-[#D4DCD2] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
                required
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">
                PG / Hostel Name
              </label>
              <input
                type="text"
                value={propertyName}
                onChange={(e) => setPropertyName(e.target.value)}
                placeholder="e.g. Sri Sai Residency PG"
                className="mt-1 h-9 w-full rounded-lg border border-[#D4DCD2] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
                required
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">
                Mobile Number
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile number"
                className="mt-1 h-9 w-full rounded-lg border border-[#D4DCD2] bg-white px-3 text-[13px] text-[#202522] tabular-nums focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
                required
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@property.in"
                className="mt-1 h-9 w-full rounded-lg border border-[#D4DCD2] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
                required
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-medium text-[#202522]">
                Password (min 8 characters)
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
                className="mt-1 h-9 w-full rounded-lg border border-[#D4DCD2] bg-white px-3 text-[13px] text-[#202522] focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
                required
              />
            </div>

            <Button type="submit" className="w-full h-10" loading={loading}>
              Create Admin Account
            </Button>
          </form>

          <p className="mt-4 text-center text-[12.5px] text-[#5B635D]">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-[#174C3C] hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
